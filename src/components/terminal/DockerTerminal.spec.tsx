import React from 'react';
import { Route } from 'react-router';
import { fireEvent, waitFor } from '@testing-library/react';
import { message, notification } from 'antd';
import { renderWithProviders } from 'utils/tests';
import DockerTerminal from './DockerTerminal';

const mockSelection = jest.fn();
const mockPaste = jest.fn();

jest.mock('xterm', () => ({
  Terminal: class {
    getSelection = mockSelection;
    paste = mockPaste;
    loadAddon = jest.fn();
    open = jest.fn();
    writeln = jest.fn();
    dispose = jest.fn();
  },
}));
jest.mock('xterm-addon-fit', () => ({
  FitAddon: class {
    fit = jest.fn();
  },
}));
jest.mock('lib/docker/dockerService', () => ({
  getDocker: async () => ({ listContainers: async () => [] }),
}));

describe('DockerTerminal clipboard shortcuts', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const readText = jest.fn();
  const writeText = jest.fn();

  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText, writeText },
    });
    jest.spyOn(notification, 'error').mockImplementation(jest.fn());
    renderWithProviders(
      <Route path="/terminal/:type/:name" component={DockerTerminal} />,
      { route: '/terminal/LND/alice' },
    );
  });

  afterEach(() => {
    if (original) Object.defineProperty(navigator, 'clipboard', original);
    else Reflect.deleteProperty(navigator, 'clipboard');
    jest.restoreAllMocks();
  });

  it('copies the selected text with Ctrl+Shift+C', async () => {
    mockSelection.mockReturnValue('selected text');
    const info = jest.spyOn(message, 'info').mockImplementation(jest.fn());
    fireEvent.keyUp(window, { ctrlKey: true, shiftKey: true, key: 'C' });
    await waitFor(() => expect(info).toHaveBeenCalled());
    expect(writeText).toHaveBeenCalledWith('selected text');
  });

  it('pastes the resolved clipboard text with Ctrl+Shift+V', async () => {
    readText.mockResolvedValue('clipboard text');
    fireEvent.keyUp(window, { ctrlKey: true, shiftKey: true, key: 'V' });
    await waitFor(() => expect(mockPaste).toHaveBeenCalledWith('clipboard text'));
  });

  it('reports a denied clipboard read', async () => {
    readText.mockRejectedValue(new Error('Permission denied'));
    fireEvent.keyUp(window, { ctrlKey: true, shiftKey: true, key: 'V' });
    await waitFor(() =>
      expect(notification.error).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Unable to access the clipboard' }),
      ),
    );
    expect(mockPaste).not.toHaveBeenCalled();
  });
});
