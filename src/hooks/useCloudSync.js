import { useEffect, useRef, useState } from 'react';
import { createCloudSync } from '../services/cloudSync.js';

export function useCloudSync({ onRemoteApplied, onStatusChange } = {}) {
  const [cloudStatus, setCloudStatus] = useState({
    enabled: false,
    state: 'local',
    pending: false,
    error: null,
    lastSyncedAt: null,
  });
  const controllerRef = useRef(null);
  const callbacksRef = useRef({ onRemoteApplied, onStatusChange });
  callbacksRef.current = { onRemoteApplied, onStatusChange };

  useEffect(() => {
    const controller = createCloudSync({
      onRemoteApplied: () => callbacksRef.current.onRemoteApplied?.(),
      onStatusChange: (status) => {
        setCloudStatus(status);
        callbacksRef.current.onStatusChange?.(status);
      },
    });
    controllerRef.current = controller;
    controller.start();
    return () => {
      controller.stop();
      controllerRef.current = null;
    };
  }, []);

  return {
    cloudStatus,
    retryCloudSync: () => controllerRef.current?.retry(),
  };
}
