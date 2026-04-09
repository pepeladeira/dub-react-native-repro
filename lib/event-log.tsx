import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

export interface EventEntry {
  id: number;
  timestamp: Date;
  type: string;
  data?: Record<string, any>;
}

interface EventLogContextType {
  events: EventEntry[];
  addEvent: (type: string, data?: Record<string, any>) => void;
  clearEvents: () => void;
}

const EventLogContext = createContext<EventLogContextType | null>(null);

export function EventLogProvider({ children }: { children: React.ReactNode }) {
  const [events, setEvents] = useState<EventEntry[]>([]);
  const counter = useRef(0);

  const addEvent = useCallback((type: string, data?: Record<string, any>) => {
    const entry: EventEntry = {
      id: counter.current++,
      timestamp: new Date(),
      type,
      data,
    };
    console.log(`[DUB_DEBUG] ${type}`, data ?? '');
    setEvents((prev) => [entry, ...prev]);
  }, []);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  return (
    <EventLogContext.Provider value={{ events, addEvent, clearEvents }}>
      {children}
    </EventLogContext.Provider>
  );
}

export function useEventLog() {
  const context = useContext(EventLogContext);
  if (!context) {
    throw new Error('useEventLog must be used within an EventLogProvider');
  }
  return context;
}
