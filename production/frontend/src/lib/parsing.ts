/** This module contains function that is intend to be used with ErrorMonad:
 *
 * Example:
 *
 * const monad = new ErrorMonad();
 * monad.apply(parse$<stuff>(input, header));
 * monad.apply(parse$<stuff>(input, header));
 * monad.apply(parse$<stuff>(input, header));
 * monad.apply(parse$<stuff>(input, header));
 *
 * if(monad.hasError){
 *   setError()
 * }
 *
 */

import { ErrorFunction } from "./types";
import { batchNumberValidator, FormatTime, ParseDanishNumber } from "./formatting";

function emptyError(header){
  return {
    valid : false,
    error : `${header} er ikke tastet ind`,
    id : header
  }
}

function successfulParse(value, header){
  return {
    valid : true,
    value : value,
    id: header
  }
}

export function parseDanishNumberBind(input: string, header: string) : ErrorFunction {
  return () => {
    const inputNumber = ParseDanishNumber(input);

    if(input === ""){ // Because Number("") == 0 for some javascript reason...
      return emptyError(header);
    }

    if(isNaN(inputNumber)){
      return {
        valid : false,
        error : `${header} er ikke et tal`,
        id : header
      }
    }

    return {
      id : header,
      valid : true,
      value : inputNumber
    }
  }
}

export function parseDanish0OrPositiveNumberBind(input: string, header : string) : ErrorFunction {
  return () => {
    const danishNumber = parseDanishNumberBind(input, header)();

    if(!danishNumber.valid){
      return danishNumber;
    }

    if(danishNumber.value < 0){
      return {
        id : header,
        valid : false,
        error : `${header} kan ikke være negativ`,
      }
    }

    return danishNumber;
  }
}


export function parseDanishPositiveNumberBind(input : string, header : string) : ErrorFunction {
  return () => {
    const danishNumber = parseDanish0OrPositiveNumberBind(input, header)();

    if(!danishNumber.valid){
      return danishNumber;
    }

    if(danishNumber.value < 0){
      return {
        id : header,
        valid : false,
        error : `${header} kan ikke være negativ`,
      }
    }
    return danishNumber;
  }
}

export function parseWholePositiveNumberBind(input: string, header : string) : ErrorFunction {
  return () => {
    const danishNumber = parseDanishPositiveNumberBind(input, header)();

    if(!danishNumber.valid){
      return danishNumber;
    }

    if (danishNumber.value !== Math.floor(danishNumber.value)){
      return {
        valid : false,
        error : `${header} er ikke et helt tal`,
        id : header,
      };
    }
    return danishNumber
  }
}

export function parseTimeBind(input : string, header: string) : ErrorFunction {
  return () => {
    if(input === ""){
      return emptyError(header);
    }

    const time = FormatTime(input);

    if(time === null){
      return {
        valid : false,
        error : `${header} er ikke formattet som et tidspunkt`,
        id : header
      };
    }

    return {
      id : header,
      valid : true,
      value : time,
    }
  }
}

export function parseBatchNumberBind(input: string, header: string) : ErrorFunction {
  return () => {
    if(input === ""){
      return emptyError(header);
    }
    if (!batchNumberValidator(input)){
      return {
        valid : false,
        error : `${header} er ikke formateret korrekt`,
        id : header
      };
    }

    return {
      id : header,
      value : input,
      valid : true
    }
  }
}

export function parseDateBind(input: string, header: string, today: Date){
  return () => {
    if (input === "") {
      return emptyError(header);
    }

    const DanishYearRegex = /(\d{2})(?:[\-\.\/\\])(\d{2})(?:[\-\.\/\\])(\d{4})/;
    const DanishYearMatch = DanishYearRegex.exec(input);
    if (DanishYearMatch != null) {
      const inputDate = new Date(Number(DanishYearMatch[3]), Number(DanishYearMatch[2]), Number(DanishYearMatch[1]));
      if(!isNaN(inputDate.getTime())){
        return successfulParse(`${DanishYearMatch[3]}-${DanishYearMatch[2]}-${DanishYearMatch[1]}`, header);
      }
    }

    const DanishRegex = /(\d{2})(?:[\-\.\/\\])(\d{2})/;
    const DanishMatch = DanishRegex.exec(input);
    if (DanishMatch != null) {
      const year = today.getFullYear();
      const inputDate = new Date(year, Number(DanishMatch[2]), Number(DanishMatch[1]));
      if(!isNaN(inputDate.getTime())){
        return successfulParse(`${year}-${DanishMatch[2]}-${DanishMatch[1]}`, header);
      }
    }

    const ISODateRegex = /(\d{4})(?:[\-\.\/\\])(\d{2})(?:[\-\.\/\\])(\d{2})/;

    const ISOMatch = ISODateRegex.exec(input);
    if (ISOMatch != null) {
      const inputDate = new Date(Number(ISOMatch[1]), Number(ISOMatch[2]), Number(ISOMatch[3]));
      if(!isNaN(inputDate.getTime())){
        return successfulParse(`${ISOMatch[1]}-${ISOMatch[2]}-${ISOMatch[3]}`, header);
      }
    }


    return {
      valid : false,
      id : header,
      error : `${header} er ikke i et dato format (DD-MM-YYYY) - Brug Dato vælgeren`
    };
  }
}

export function parseTextBind(input: string, header: string, minCharacters: number, maxCharacters: number) : ErrorFunction {
  return () => {
    if (input.length <= minCharacters){
      return {
        valid : false,
        id : header,
        error : `${header} er mindre end ${minCharacters} lang, som den ellers skal være.`
      }
    }

    if (maxCharacters < input.length){
      return {
        valid : false,
        id : header,
        error : `${header} er længere end ${maxCharacters} lang, som den må skal være.`
      }
    }

    return {
      id : header,
      value : input,
      valid : true
    }
  }
}

export function parseRegexText(input : string, header: string, minCharacters: number, maxCharacters: number, regex: RegExp, regexErrorMessage: string){
  return () => {
    const text = parseTextBind(input, header, minCharacters, maxCharacters)();

    if (!text.valid){
      return text
    }

    if(!regex.test(input)){
      return {
        valid : false,
        id : header,
        error : regexErrorMessage // This is like impossible to generate based on the regex
      }
    }

    return text;
  }
}

export function parseNegatedRegexText(input : string, header: string, minCharacters: number, maxCharacters: number, regex: RegExp, regexErrorMessage: string){
  return () => {
    const text = parseTextBind(input, header, minCharacters, maxCharacters)();

    if (!text.valid){
      return text
    }

    if(regex.test(input) === null){
      return {
        valid : false,
        id : header,
        error : regexErrorMessage // This is like impossible to generate based on the regex
      }
    }

    return text;
  }
}
