export const maxManagedCrews = 3;

export const minCrewMembers = 5;
export const maxCrewMembers = 10;
export const crewSizeRequirement = `Crews must have ${minCrewMembers} to ${maxCrewMembers} members to finalize.`;

export function isCrewSizeEligible(count: number) {
  return count >= minCrewMembers && count <= maxCrewMembers;
}
