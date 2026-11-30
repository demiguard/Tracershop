import React from "react";

const seconds_1 = 1000

import {describe, it, expect} from "@jest/globals"
import { parseRegexText } from "~/lib/parsing";

describe("Parsing tests", () => {
  it("Parsing - Regex", () => {
    const {valid, value, error, id} = parseRegexText(
      "HELLOWORLD",
      "Blah with spaces",
      3,
      10000,
      new RegExp("[a-zA-Z0-9æøåÆØÅ\-]+"),
      "Error"
    )();

    expect(valid).toBeTruthy()
    expect(id).toBe("Blah with spaces")
    expect(value)
    expect(error).toBeUndefined();

  }, seconds_1);


})
