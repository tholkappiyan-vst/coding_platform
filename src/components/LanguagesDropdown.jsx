import React from "react";
import Select from "react-select";
import { customStyles } from "../constants/customStyles";
import { languageOptions } from "../constants/languageOptions";

const LanguagesDropdown = ({ onSelectChange, language, options }) => {
  const opts = options || languageOptions;
  return (
    <Select
      placeholder={`Filter By Category`}
      options={opts}
      styles={customStyles}
      value={language || opts[0]}
      onChange={(selectedOption) => onSelectChange(selectedOption)}
    />
  );
};

export default LanguagesDropdown;