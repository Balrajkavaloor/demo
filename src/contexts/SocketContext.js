import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const { user, accessToken } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (user && accessToken) {
      // Simulate socket connection without actually connecting
      console.log('Simulating socket connection');
      setConnected(true);
      
      // Create a mock socket object with enhanced functionality
      const mockSocket = {
        emit: (event, data) => {
          console.log(`Mock socket emit: ${event}`, data);
          
          // Simulate some responses
          if (event === 'send-invitation') {
            setTimeout(() => {
              toast.success('Game invitation sent!');
            }, 500);
          }
          
          // Handle game completion events
          if (event === 'gameCompleted') {
            console.log('Game completed, updating stats:', data);
            
            // Emit stats update event to Dashboard
            setTimeout(() => {
              // Simulate real-time stats update
              const event = new CustomEvent('gameCompleted', {
                detail: {
                  gameId: data.gameId,
                  winner: data.winner,
                  playerStats: data.playerStats
                }
              });
              window.dispatchEvent(event);
            }, 100);
          }
        },
        on: (event, callback) => {
          console.log(`Mock socket listener added: ${event}`);
          
          // Handle incoming events
          if (event === 'gameCompleted') {
            // Listen for game completion events from the backend
            window.addEventListener('gameCompleted', (e) => {
              callback(e.detail);
            });
          }
        },
        off: (event) => {
          console.log(`Mock socket listener removed: ${event}`);
          
          if (event === 'gameCompleted') {
            window.removeEventListener('gameCompleted', (e) => {
              // Remove listener
            });
          }
        },
        close: () => {
          console.log('Mock socket closed');
          setConnected(false);
        }
      };

      setSocket(mockSocket);

      return () => {
        mockSocket.close();
      };
    }
  }, [user, accessToken]);

  const joinGame = (gameId) => {
    if (socket && connected) {
      socket.emit('join-game', gameId);
    }
  };

  const callNumber = (gameId, number) => {
    if (socket && connected) {
      socket.emit('call-number', { gameId, number });
    }
  };

  const sendInvitation = (opponentId, gameId) => {
    if (socket && connected) {
      socket.emit('send-invitation', { opponentId, gameId });
    }
  };

  const respondToInvitation = (gameId, accepted) => {
    if (socket && connected) {
      socket.emit('invitation-response', { gameId, accepted });
    }
  };

  const value = {
    socket,
    connected,
    joinGame,
    callNumber,
    sendInvitation,
    respondToInvitation
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
