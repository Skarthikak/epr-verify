import { describe, expect, it } from "vitest";
import {
  parseCpcbPwpPage,
  type PdfTextFragment,
} from "../public-pwp-list";

describe("parseCpcbPwpPage", () => {
  it("reconstructs the name, address, and state from PDF table columns", () => {
    const fragments: PdfTextFragment[] = [
      { text: "1", x: 88, y: 630.7, width: 7 },
      { text: "V.V. Industries,", x: 129.86, y: 630.7, width: 81 },
      { text: "VZN", x: 158.66, y: 616.9, width: 24 },
      {
        text: "Sy. No. 136/A, Kota Gandredu (V), Gurla",
        x: 235.13,
        y: 630.7,
        width: 217,
      },
      {
        text: "(M), Vizianagaram District Pin Code: is",
        x: 240.89,
        y: 616.9,
        width: 206,
      },
      { text: "535217", x: 323.93, y: 603.1, width: 40 },
      { text: "Andhra", x: 485.14, y: 630.7, width: 39 },
      { text: "Pradesh", x: 482.14, y: 616.9, width: 45 },
      { text: "2", x: 88, y: 588.82, width: 7 },
      { text: "Sri Vijaya", x: 145.34, y: 588.82, width: 51 },
      {
        text: "R.Sy. No. 236, Rangampeta, East Godavari District",
        x: 234.17,
        y: 588.82,
        width: 219,
      },
      { text: "Andhra Pradesh", x: 482.14, y: 588.82, width: 90 },
    ];

    expect(parseCpcbPwpPage(fragments, 3)).toEqual([
      {
        serial_number: 1,
        unit_name: "V.V. Industries, VZN",
        address:
          "Sy. No. 136/A, Kota Gandredu (V), Gurla (M), Vizianagaram District Pin Code: is 535217",
        state: "Andhra Pradesh",
      },
      {
        serial_number: 2,
        unit_name: "Sri Vijaya",
        address: "R.Sy. No. 236, Rangampeta, East Godavari District",
        state: "Andhra Pradesh",
      },
    ]);
  });

  it("fails explicitly when a row is missing a required column", () => {
    expect(() =>
      parseCpcbPwpPage(
        [
          { text: "1", x: 88, y: 630, width: 7 },
          { text: "Unit", x: 130, y: 630, width: 25 },
        ],
        4,
      ),
    ).toThrow(/row 1 on PDF page 4/);
  });

  it("preserves an address that is absent from the source as null", () => {
    expect(
      parseCpcbPwpPage(
        [
          { text: "63", x: 85, y: 145, width: 13 },
          { text: "India Pack", x: 142, y: 145, width: 56 },
          { text: "Daman &", x: 479, y: 145, width: 50 },
          { text: "Diu", x: 495, y: 132, width: 18 },
        ],
        7,
      ),
    ).toEqual([
      {
        serial_number: 63,
        unit_name: "India Pack",
        address: null,
        state: "Daman & Diu",
      },
    ]);
  });
});
