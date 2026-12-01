import assert from "node:assert/strict";
import test from "node:test";
import { parseCsv, suggestMapping, cellOf } from "../src/spreadsheet-import.ts";

test("parses quoted fields, doubled quotes, CRLF and a BOM", () => {
  const rows = parseCsv('﻿Nom,Téléphone,Notes\r\n"Ngono, Awa",699000001,"Dit ""urgent"""\r\n\r\nPaul,677000002,\n');
  assert.deepEqual(rows, [["Nom", "Téléphone", "Notes"], ["Ngono, Awa", "699000001", 'Dit "urgent"'], ["Paul", "677000002", ""]]);
});

test("detects semicolon spreadsheets", () => {
  assert.deepEqual(parseCsv("nom;adresse\nAwa;Akwa, Douala"), [["nom", "adresse"], ["Awa", "Akwa, Douala"]]);
});

test("maps English and French headers to fields", () => {
  const mapping = suggestMapping(["Nom du client", "Téléphone", "Courriel", "Adresse", "Autre"], "customers");
  assert.deepEqual(mapping, { name: 0, phone: 1, email: 2, company: null, address: 3, notes: null });
  assert.equal(cellOf([" Awa ", "699"], mapping, "name"), "Awa");
  assert.equal(cellOf(["Awa"], mapping, "company"), "");
});
