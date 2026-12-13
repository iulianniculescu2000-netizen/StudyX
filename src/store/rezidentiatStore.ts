import { create } from 'zustand';
import type { Quiz } from '../types';

interface RezidentiatState {
  kumarQuiz: Quiz | null;
  isLoading: boolean;
  error: string | null;
  loadKumarFlashcards: () => Promise<Quiz | null>;
}

export const useRezidentiatStore = create<RezidentiatState>((_set, get) => ({
  kumarQuiz: null,
  isLoading: false,
  error: null,
  
  loadKumarFlashcards: async () => {
    if (get().kumarQuiz !== null) return get().kumarQuiz;
    if (get().isLoading) return null;
    
    // The bundled Kumar deck was removed from the app; new flashcards will replace it gradually.
    return null;
  }
}));
