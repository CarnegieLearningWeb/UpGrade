import { AbstractControl, FormArray, ValidationErrors, ValidatorFn } from '@angular/forms';
import { FACTORIAL_NAME_FORBIDDEN_CHARACTERS } from './factorial-helper.service';

const normalizeName = (value: string) => (value || '').trim().toLowerCase();

export function forbiddenFactorialCharactersValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    FACTORIAL_NAME_FORBIDDEN_CHARACTERS.test(control.value || '') ? { forbiddenCharacters: true } : null;
}

export function uniqueNameValidator(otherNames: string[]): ValidatorFn {
  const taken = new Set(otherNames.map(normalizeName));
  return (control: AbstractControl): ValidationErrors | null =>
    control.value && taken.has(normalizeName(control.value)) ? { duplicateName: true } : null;
}

/** On the levels FormArray: flags each level whose name repeats an earlier one (case-insensitive). */
export function uniqueLevelNamesValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const levels = (control as FormArray).controls;
    const seen = new Set<string>();
    let hasDuplicate = false;
    levels.forEach((level) => {
      const nameControl = level.get('name');
      const name = normalizeName(nameControl.value);
      const { duplicateName, ...otherErrors } = nameControl.errors || {};
      const isDuplicate = !!name && seen.has(name);
      if (isDuplicate !== !!duplicateName) {
        const errors = isDuplicate ? { ...otherErrors, duplicateName: true } : otherErrors;
        nameControl.setErrors(Object.keys(errors).length ? errors : null);
      }
      hasDuplicate = hasDuplicate || isDuplicate;
      seen.add(name);
    });
    return hasDuplicate ? { duplicateLevelNames: true } : null;
  };
}
