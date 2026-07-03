"use client";

import * as React from "react";

import { Label } from "@/components/ui/label";
import { CountrySelect } from "@/components/ui/country-select";
import { CitySelect } from "@/components/ui/city-select";

// Coordina los selectores de país y ciudad del perfil profesional: la ciudad
// depende del país, así que ambos viven en un mismo componente cliente. Al
// cambiar de país se resetea la ciudad (la anterior ya no aplica). Cada selector
// emite su valor en un <input type="hidden"> con el name esperado por el action.

type Props = {
  initialCountry: string;
  initialCity: string;
};

export function ProfileLocationFields({ initialCountry, initialCity }: Props) {
  const [country, setCountry] = React.useState(initialCountry || "PE");
  const [city, setCity] = React.useState(initialCity || "");

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="country">País</Label>
        <CountrySelect
          id="country"
          name="country"
          value={country}
          onValueChange={(code) => {
            setCountry(code);
            setCity("");
          }}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="city">Ciudad</Label>
        <CitySelect
          id="city"
          name="city"
          country={country}
          value={city}
          onValueChange={setCity}
        />
      </div>
    </>
  );
}
