import data from './placeholder-images.json';

export type ImagePlaceholder = {
  id: string;
  description: string;
  imageUrl: string;
  imageHint: string;
};

export const PatientAvatars: ImagePlaceholder[] = data.patientAvatars;

export function getAvatarById(id: string): ImagePlaceholder | undefined {
  return PatientAvatars.find((avatar) => avatar.id === id);
}
