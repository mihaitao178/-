
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { ScheduleEvent } from '../types';

let supabase: SupabaseClient | null = null;

export const initSupabase = (url: string, key: string) => {
  if (!url || !key) {
    supabase = null;
    return null;
  }
  try {
    supabase = createClient(url, key);
    return supabase;
  } catch (e) {
    console.error("Supabase init failed", e);
    return null;
  }
};

export const getSupabase = () => supabase;

// --- DB Operations ---

// 1. Fetch All Events
export const fetchCloudEvents = async (): Promise<ScheduleEvent[]> => {
  if (!supabase) throw new Error("Cloud not connected");
  
  const { data, error } = await supabase
    .from('events')
    .select('*');

  if (error) throw error;
  
  // Map back from DB structure to App structure
  return data.map((row: any) => row.event_data as ScheduleEvent);
};

// 2. Upsert (Insert or Update) Event
export const saveCloudEvent = async (event: ScheduleEvent) => {
  if (!supabase) return;
  
  const { error } = await supabase
    .from('events')
    .upsert({
      id: event.id,
      date: event.date,
      event_data: event
    }, { onConflict: 'id' });

  if (error) console.error("Cloud Save Error:", error);
};

// 3. Delete Event
export const deleteCloudEvent = async (id: string) => {
  if (!supabase) return;

  const { error } = await supabase
    .from('events')
    .delete()
    .eq('id', id);

  if (error) console.error("Cloud Delete Error:", error);
};

// 4. Batch Import
export const batchSaveCloudEvents = async (events: ScheduleEvent[]) => {
    if (!supabase) return;
    
    // Transform to DB rows
    const rows = events.map(e => ({
        id: e.id,
        date: e.date,
        event_data: e
    }));

    const { error } = await supabase
        .from('events')
        .upsert(rows, { onConflict: 'id' });
        
    if (error) console.error("Batch Import Error:", error);
};
