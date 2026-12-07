import { useEffect, useState, useRef } from 'react';
import type { BotStatus, WebSocketMessage, ActivityLog } from '@shared/schema';

export function useWebSocket() {
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [nearbyEntities, setNearbyEntities] = useState<any[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      
      // Clear any pending reconnection
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);
        
        switch (message.type) {
          case 'bot_status':
            setBotStatus(message.data);
            if (message.data.inventory) setInventory(message.data.inventory);
            if (message.data.nearbyEntities) setNearbyEntities(message.data.nearbyEntities);
            break;
          case 'activity_log':
            setActivityLogs(prev => [...prev, message.data].slice(-50)); // Keep last 50 logs
            break;
          case 'command_update':
            // Handle command updates if needed
            break;
          case 'error':
            console.error('WebSocket error:', message.data);
            break;
          default:
            console.warn('Unknown WebSocket message type:', message.type);
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
      
      // Attempt to reconnect after 3 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        console.log('Attempting to reconnect WebSocket...');
        connect();
      }, 3000);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
    };
  };

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return {
    botStatus,
    activityLogs,
    inventory,
    nearbyEntities,
    isConnected,
  };
}
