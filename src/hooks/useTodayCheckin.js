import { useQuery } from "@tanstack/react-query";
import { checkinApi } from "../services/api";
import { queryKeys } from "../services/queryKeys";
import { todayLocalISO } from "../utils/workforce";

export const todayCheckinKey = () => queryKeys.checkin.today(todayLocalISO());

/**
 * Today's check-in status. The page header and the check-in modal both need it, so they share
 * one key and therefore one request. Coming back to the tab always asks again.
 */
export function useTodayCheckin(enabled) {
  return useQuery({
    queryKey: todayCheckinKey(),
    queryFn: ({ signal }) => checkinApi.getToday(signal),
    enabled,
    staleTime: 10_000, // only covers both components mounting for the same page
    refetchOnWindowFocus: "always",
  });
}
