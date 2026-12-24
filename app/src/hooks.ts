import { QueryClient, useMutation, useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import {
  DeckDetail,
  DeckSummary,
  History,
  MaterialSubmission,
  PomodoroPayload
} from "@/types";

export function queryKeys(accountId: string) {
  return {
    decks: ["decks", accountId] as const,
    home: ["home", accountId] as const,
    history: ["history", accountId] as const,
    deck: (deckId: string) => ["deck", accountId, deckId] as const
  };
}

export async function invalidateLearningData(
  queryClient: QueryClient,
  accountId: string,
  deckId?: string
): Promise<void> {
  const keys = queryKeys(accountId);
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({ queryKey: keys.decks }),
    queryClient.invalidateQueries({ queryKey: keys.home }),
    queryClient.invalidateQueries({ queryKey: keys.history })
  ];
  if (deckId) {
    tasks.push(queryClient.invalidateQueries({ queryKey: keys.deck(deckId) }));
  }
  await Promise.all(tasks);
}

export interface HomeData {
  decks: DeckSummary[];
  history: History;
}

export function useHome(accountId: string) {
  return useQuery<HomeData>({
    queryKey: queryKeys(accountId).home,
    queryFn: async () => {
      const [decks, history] = await Promise.all([api.listDecks(), api.getHistory(200)]);
      return { decks, history };
    }
  });
}

export function useDecks(accountId: string) {
  return useQuery<DeckSummary[]>({
    queryKey: queryKeys(accountId).decks,
    queryFn: () => api.listDecks()
  });
}

export function useDeck(accountId: string, deckId: string) {
  return useQuery<DeckDetail>({
    queryKey: queryKeys(accountId).deck(deckId),
    queryFn: () => api.getDeck(deckId)
  });
}

export function useHistory(accountId: string) {
  return useQuery<History>({
    queryKey: queryKeys(accountId).history,
    queryFn: () => api.getHistory(200)
  });
}

export function useCreateDeck() {
  return useMutation<DeckDetail, Error, MaterialSubmission>({
    mutationFn: (input) => api.createMaterial(input)
  });
}

export function useDeleteDeck() {
  return useMutation<void, Error, string>({
    mutationFn: (deckId) => api.deleteDeck(deckId)
  });
}

export function useSavePomodoro() {
  return useMutation<unknown, Error, PomodoroPayload>({
    mutationFn: (payload) => api.savePomodoro(payload)
  });
}
