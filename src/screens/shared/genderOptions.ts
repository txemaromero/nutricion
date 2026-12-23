import { t } from '@/i18n';
import { GENDERS } from '@/types';

export const GENDER_OPTIONS = GENDERS.map((value) => ({ value, label: t(`gender.${value}`) }));
