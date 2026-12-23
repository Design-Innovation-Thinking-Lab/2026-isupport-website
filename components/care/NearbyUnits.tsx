import type { ReactNode } from "react";
import type { CityChoice } from "@/lib/care/region";
import { OTHER_CITY_NOTE } from "@/lib/care/region";
import type { UnitType } from "@/lib/care/types";
import { NEARBY_LIMIT, otherDistrictUnits, placedUnits, UNITS_SRC } from "@/lib/care/units";
import SourceNote from "./SourceNote";
import UnitCard from "./UnitCard";

interface NearbyUnitsProps {
  city: CityChoice;
  /** 行政區；沒選時不列單位 */
  district?: string;
  type: UnitType;
  /** 這一區和同縣市都查不到單位時顯示的內容（例如撥電話詢問的按鈕） */
  empty?: ReactNode;
  /** 其他縣市時顯示的內容（例如撥 1966）；沒給就只顯示只收錄雙北的說明 */
  other?: ReactNode;
}

/** 附近的單位：這一區最多 3 家；這一區沒有就寫明並改列同縣市的其他幾間；其他縣市不列單位。 */
export default function NearbyUnits({ city, district, type, empty, other }: NearbyUnitsProps) {
  if (city === "other") {
    return (
      <>
        <p className="care-note">{OTHER_CITY_NOTE}</p>
        {other}
      </>
    );
  }
  if (!district) return null;
  const here = placedUnits({ city, district, type }).slice(0, NEARBY_LIMIT);
  const fallback = here.length === 0 ? otherDistrictUnits({ city, district, type }) : [];
  const list = here.length > 0 ? here : fallback;
  return (
    <>
      {here.length === 0 && list.length > 0 && <p><strong>這一區沒有，以下是同縣市的其他幾間</strong></p>}
      {list.map((u) => (
        <UnitCard key={u.name + u.phone} unit={u} />
      ))}
      {list.length === 0 && empty}
      {list.length > 0 && <SourceNote source={UNITS_SRC[city]} />}
    </>
  );
}
