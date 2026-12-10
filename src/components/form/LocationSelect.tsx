"use client";
import React, { useEffect, useId, useState } from "react";
import DropdownSelect from "./DropdownSelect";
import { LGAS_BY_STATE, NIGERIA_STATES, toKnownLga, toKnownState } from "../../utils/nigeriaLocations";

type Props = {
  onChange: (value: { state: string; lga: string }) => void;
  error?: { state?: string; lga?: string };
  /** Saved values; may arrive after the first render (edit pages load the profile first) */
  state?: string;
  lga?: string;
  mobileFriendly?: boolean;
};

/** A saved state in the list's spelling; a value we can't place is kept as typed, so saving never wipes it */
const resolveState = (value?: string) => toKnownState(value) || value?.trim() || "";
const resolveLga = (state: string, value?: string) => toKnownLga(state, value) || value?.trim() || "";

/** The saved value goes first if it isn't in the list, so it still shows as selected */
const withSaved = (options: readonly string[], saved: string) =>
  saved && !options.includes(saved) ? [saved, ...options] : [...options];

const LocationSelect: React.FC<Props> = ({ onChange, error, state, lga, mobileFriendly = false }) => {
  const [selectedState, setSelectedState] = useState(() => resolveState(state));
  const [selectedLga, setSelectedLga] = useState(() => resolveLga(resolveState(state), lga));
  const stateId = useId();
  const lgaId = useId();

  // Pick up saved values that arrive after the first render. Our own changes come back
  // through the parent unchanged, so this only acts on genuinely new values.
  useEffect(() => {
    if (!state) return;
    const nextState = resolveState(state);
    setSelectedState(nextState);
    setSelectedLga((current) => (lga ? resolveLga(nextState, lga) : current));
  }, [state, lga]);

  // Notify parent when changes occur
  useEffect(() => {
    onChange({ state: selectedState, lga: selectedLga });
  }, [selectedState, selectedLga, onChange]);

  const states = withSaved(NIGERIA_STATES, selectedState);
  const lgas = selectedState ? withSaved(LGAS_BY_STATE[selectedState] ?? [], selectedLga) : [];

  const chooseState = (value: string) => {
    if (value === selectedState) return;
    setSelectedState(value);
    setSelectedLga("");
  };

  return (
    <div className={"flex flex-col gap-4"}>
      {/* State Select */}
      <div className="flex flex-col">
        <label htmlFor={stateId} className="text-xs sm:text-sm   text-[#323338]">
          Select State
        </label>
        {mobileFriendly ? (
          <DropdownSelect
            id={stateId}
            value={selectedState}
            options={states}
            placeholder="Select State"
            onChange={chooseState}
            invalid={Boolean(error?.state)}
            className="min-h-11 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-black"
          />
        ) : (
          <select
            id={stateId}
            value={selectedState}
            onChange={(e) => chooseState(e.target.value)}
            aria-invalid={Boolean(error?.state) || undefined}
            className={`border rounded-md p-2 text-black ${
              error?.state ? "border-red-500" : "border-gray-300"
            }`}
          >
            <option value="">Select State</option>
            {states.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        )}
        {error?.state && (
          <p className="text-red-500 text-sm mt-1">Please select a state.</p>
        )}
      </div>

      {/* LGA Select */}
      <div className="flex flex-col">
        <label htmlFor={lgaId} className="text-xs sm:text-sm   text-[#323338]">
          Select LGA
        </label>
        {mobileFriendly ? (
          <DropdownSelect
            id={lgaId}
            value={selectedLga}
            options={lgas}
            placeholder={selectedState ? "Select LGA" : "Select a state first"}
            onChange={setSelectedLga}
            disabled={!selectedState}
            invalid={Boolean(error?.lga)}
            className="min-h-11 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-black"
          />
        ) : (
          <select
            id={lgaId}
            value={selectedLga}
            onChange={(e) => setSelectedLga(e.target.value)}
            disabled={!selectedState}
            aria-invalid={Boolean(error?.lga) || undefined}
            className={`border rounded-md p-2 text-black ${
              error?.lga ? "border-red-500" : "border-gray-300"
            }`}
          >
            <option value="">{selectedState ? "Select LGA" : "Select a state first"}</option>
            {lgas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        )}
        {error?.lga && (
          <p className="text-red-500 text-sm mt-1">Please select an LGA.</p>
        )}
      </div>
    </div>
  );
};

export default LocationSelect;
