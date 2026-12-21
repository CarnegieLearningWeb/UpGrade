import { FormArray, FormControl, FormGroup } from '@angular/forms';
import {
  forbiddenFactorialCharactersValidator,
  uniqueLevelNamesValidator,
  uniqueNameValidator,
} from './factorial-form-validators';

describe('factorial form validators', () => {
  describe('forbiddenFactorialCharactersValidator', () => {
    it('rejects "=" and ";", which would make condition codes ambiguous', () => {
      const validator = forbiddenFactorialCharactersValidator();
      expect(validator(new FormControl('Color=Red'))).toEqual({ forbiddenCharacters: true });
      expect(validator(new FormControl('Red; Blue'))).toEqual({ forbiddenCharacters: true });
      expect(validator(new FormControl('Red, Blue'))).toBeNull();
      expect(validator(new FormControl(null))).toBeNull();
    });
  });

  describe('uniqueNameValidator', () => {
    it('rejects a name already taken by another factor, ignoring case and surrounding spaces', () => {
      const validator = uniqueNameValidator(['Color']);
      expect(validator(new FormControl(' color '))).toEqual({ duplicateName: true });
      expect(validator(new FormControl('Shape'))).toBeNull();
    });
  });

  describe('uniqueLevelNamesValidator', () => {
    const levels = (...names: string[]) =>
      new FormArray(
        names.map((name) => new FormGroup({ name: new FormControl(name) })),
        [uniqueLevelNamesValidator()]
      );

    it('flags every repeat after the first, and clears the flag once the repeat is fixed', () => {
      const array = levels('Red', 'Blue', 'red');

      expect(array.errors).toEqual({ duplicateLevelNames: true });
      expect(array.at(0).get('name').errors).toBeNull();
      expect(array.at(2).get('name').errors).toEqual({ duplicateName: true });

      array.at(2).get('name').setValue('Green');

      expect(array.errors).toBeNull();
      expect(array.at(2).get('name').errors).toBeNull();
    });

    it('ignores empty names', () => {
      expect(levels('', '').errors).toBeNull();
    });
  });
});
