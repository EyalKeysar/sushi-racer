import { makeRacer as makeSharedRacer, type RacerDTO } from '@sushi/shared';

export function makeRacer(p: Partial<RacerDTO> & { racerId: string; slot: number }): RacerDTO {
  return makeSharedRacer({
    displayName: p.racerId,
    sushi: 'salmon-nigiri',
    status: 'RACING',
    ...p,
  });
}
