"use client";

import { useState } from "react";
import { PhoneInput as IntlPhoneInput } from "react-international-phone";
import "react-international-phone/style.css";

import { isPhoneValid } from "@/lib/phone";

type Props = {
  name: string;
  defaultValue?: string;
  required?: boolean;
  /** Código ISO2 en minúscula del país inicial. Default Perú ('pe'). */
  defaultCountry?: string;
  /** Notifica al padre el valor E.164 y si es válido (para validación inline). */
  onChange?: (value: string, valid: boolean) => void;
};

// Wrapper de react-international-phone con estética KCAELUM v8.
// - Mantiene el valor E.164 en un <input hidden name={name}> para que viaje
//   en el FormData del Server Action sin JS extra.
// - El selector de país muestra la bandera + prefijo; al cambiar país cambia
//   el prefijo automáticamente.
export function PhoneInput({
  name,
  defaultValue = "",
  required = false,
  defaultCountry = "pe",
  onChange,
}: Props) {
  const [phone, setPhone] = useState(defaultValue);

  return (
    <div className="kc-phone-input">
      <input type="hidden" name={name} value={phone} required={required} />
      <IntlPhoneInput
        defaultCountry={defaultCountry}
        value={phone}
        onChange={(value) => {
          setPhone(value);
          onChange?.(value, value ? isPhoneValid(value) : !required);
        }}
        className="flex w-full"
        inputClassName="!h-10 !w-full !rounded-l-none !rounded-r-lg !border !border-l-0 !border-border !bg-surface !px-3 !py-2 !text-sm !text-foreground focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-ring"
        countrySelectorStyleProps={{
          buttonClassName:
            "!h-10 !rounded-l-lg !rounded-r-none !border !border-border !bg-surface !px-2",
          dropdownStyleProps: {
            className: "!bg-card !border !border-border !text-foreground",
          },
        }}
      />
    </div>
  );
}
