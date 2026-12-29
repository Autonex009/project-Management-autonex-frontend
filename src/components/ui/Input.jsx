/* eslint-disable react/prop-types */
import React, { forwardRef } from "react";

const Input = forwardRef(({ label, error, className = "", ...props }, ref) => {
  return (
    <div className="w-full">
      {label && (
        <label className="field-label mb-[6px]">
          {label}
        </label>
      )}
      <input
        ref={ref}
        className={`
 input
 ${
   error
     ? "!border-[#D12F49] focus:!ring-[#D12F49]/20"
     : ""
 }
 ${className}
 `}
        {...props}
      />
      {error && (
        <p className="mt-1.5 text-[11.5px] font-medium text-[#A3142D]">
          {error}
        </p>
      )}
    </div>
  );
});

Input.displayName = "Input";

export default Input;
