import { useQuery } from '@tanstack/react-query';
import { plantSpeciesApi, queryKeys } from '@/lib/api';

export function usePlantSpeciesList() {
  return useQuery({
    queryKey: queryKeys.plantSpecies.list(),
    queryFn: plantSpeciesApi.fetchPlantSpecies,
    staleTime: 1000 * 60 * 5,
  });
}
