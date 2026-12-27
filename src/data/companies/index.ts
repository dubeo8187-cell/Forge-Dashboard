import { CompanyDataStore } from '../types';
import { bharatForgeData } from './01-bharat-forge';
import { cieAutomotiveData } from './02-cie-automotive';
import { kalyaniTechnoforgeData } from './03-kalyani-technoforge';
import { westernHeatForgeData } from './04-western-heat-forge';
import { sbForgetechData } from './05-sb-forgetech';
import { krishanveerForgeData } from './06-krishanveer-forge';
import { ssmForgeData } from './07-ssm-forge';

export const BASE_COMPANIES: CompanyDataStore[] = [
  bharatForgeData,
  cieAutomotiveData,
  kalyaniTechnoforgeData,
  westernHeatForgeData,
  sbForgetechData,
  krishanveerForgeData,
  ssmForgeData,
];

export const COMPANY_MAP_BASE: Record<string, CompanyDataStore> = Object.fromEntries(
  BASE_COMPANIES.map((c) => [c.id, c])
);
