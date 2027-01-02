/* California code editions, occupancy and construction tracks, and milestones.
   src: 's' = sourced from a web search summary (not read in full); 'a' = from AI memory, check against the code.
   Links go to archive.org; no code text is copied into this repo. */
window.CODES = (function () {
const A = id => 'https://archive.org/details/' + id;
const DGS = 'https://www.dgs.ca.gov/BSC/About/History-of-the-California-Building-Code--Title-24-Part-2';
const editions = [ /* [year, effective, model code, [[label, id]]] */
 [1989,'Jul 1, 1989 (state); Jan 1, 1990 (private)','UBC 1988',[]],
 [1992,'Jul 1, 1992','UBC 1991',[['UBC 1991, model code',  'gov.law.icbo.building.1991']]],
 [1995,'Jan 1, 1996','UBC 1994',[['UBC 1994, model code (borrow)','uniformbuildingc00inte']]],
 [1998,'Jul 1, 1999','UBC 1997',[['UBC 1997, model code (borrow)','uniformbuildingc0002inte']]],
 [2001,'Nov 1, 2002','UBC 1997',[]],
 [2007,'Jan 1, 2008','IBC 2006',[['CBC vol 1','gov.ca.bsc.title24.part02.vol01'],['CBC vol 2','gov.ca.bsc.title24.part02.vol02']]],
 [2010,'Jan 1, 2011','IBC 2009',[['CBC vol 1','gov.ca.bsc.title24.2010.part02.1'],['CBC vol 2','gov.ca.bsc.title24.2010.part02.2']]],
 [2013,'Jan 1, 2014','IBC 2012',[['CBC vol 1','gov.ca.bsc.2013.02.1'],['CBC vol 2','gov.ca.bsc.2013.02.2']]],
 [2016,'Jan 1, 2017','IBC 2015',[['CBC vol 1','gov.ca.bsc.title24.2016.02.1'],['CBC vol 2','gov.ca.bsc.title24.2016.02.2']]],
 [2019,'Jan 1, 2020','IBC 2018',[['CBC vol 1','2019californiabu01unse'],['CBC vol 2','2019californiabu02unse']]],
 [2022,'Jan 1, 2023','IBC 2021',[['CBC vol 1','2022californiabu02unse'],['CBC vol 2','2022californiabu01unse']]],
 [2025,'Jan 1, 2026','IBC 2024',[['Building code, file 1','gov.ca.bsc.building.1.2025'],['Building code, file 2','gov.ca.bsc.building.2.2025']]]
].map(e => ({ year: e[0], effective: e[1], base: e[2], links: e[3].map(l => [l[0], A(l[1])]) }));
/* older model code editions (used by cities before the statewide code): [year, id, 'free'|'borrow'] */
const ubc = [[1927,'UniformBuildingCode1927'],[1935,'UniformBuildingCode1935'],[1937,'UniformBuildingCode1937'],[1940,'UniformBuildingCode1940'],[1943,'UniformBuildingCode1943'],[1946,'UniformBuildingCode1946'],[1949,'UniformBuildingCode1949'],[1952,'UniformBuildingCode1952'],[1955,'UniformBuildingCode1955'],[1958,'UniformBuildingCode1958'],[1961,'UniformBuildingCode1961'],[1964,'UniformBuildingCode1964'],[1967],[1970],[1973,'uniformbuildingc0000vari_j5e5','borrow'],[1976,'uniformbuildingc0000unse_f6u5','borrow'],[1979,'uniformbuildingc0000vari_l1f7','borrow'],[1982],[1985],[1988,'uniformbuildingc1988vari_1988','borrow'],[1991,'gov.law.icbo.building.1991'],[1994,'uniformbuildingc00inte','borrow'],[1997,'uniformbuildingc0002inte','borrow']]
 .map(u => ({ year: u[0], url: u[1] ? A(u[1]) : '', how: u[1] ? u[2] || 'free' : '' }));
/* rows: [group, name, labels for 1989-92, 1995-2001, 2007 onward, first edition index or 0, {year: label} where a page shows otherwise] */
const occupancy = [
 ['Assembly','Theaters with a stage','A-1, A-2','A-1, A-2','A-1'],
 ['Assembly','Halls, restaurants, bars','A-2.1, A-3','A-2.1, A-3','A-2, A-3'],
 ['Assembly','Arenas and outdoor seating','A-4','A-4','A-4, A-5'],
 ['Business','Offices','B-2','B','B'],
 ['Business','Laboratory suites','','','L'],
 ['Educational','Schools and child care','E-1, E-2, E-3','E-1, E-2, E-3','E, I-4'],
 ['Factory','Factory and industrial','B-2, B-4','F-1, F-2','F-1, F-2'],
 ['Hazardous','Hazardous materials','H-1 to H-7','H-1 to H-7','H-1 to H-5'],
 ['Institutional','Hospitals and medical care','I-1.1, I-1.2, I-2','I-1.1, I-1.2, I-2','I-2, I-2.1',0,{2025:'I-2'}],
 ['Institutional','Detention','I-3','I-3','I-3',0,{2019:'I-3, R-2.2',2022:'I-3, R-2.2',2025:'I-3, R-2.2'}],
 ['Institutional','Assisted living and supervised care','','','R-2.1, R-4',0,{2007:'I-1, R-4'}],
 ['Mercantile','Retail','B-2','M','M'],
 ['Residential','Hotels and short stays','R-1','R-1','R-1'],
 ['Residential','Apartments','R-1','R-1','R-2'],
 ['Residential','Houses and small care homes','R-3','R-3','R-3, R-3.1'],
 ['Storage','Storage and repair garages','B-1, B-3, B-4','S-1 to S-5','S-1, S-2'],
 ['Utility','Private garages, sheds','M','U-1, U-2','U']
];
const construction = [
 ['Type I','Most fire-resistive','I-F.R.','I-F.R.','IA'],
 ['Type I','Fire-resistive, lower rating','II-F.R.','II-F.R.','IB'],
 ['Type II','Noncombustible, one hour','II one-hour','II one-hour','IIA'],
 ['Type II','Noncombustible, unrated','II-N','II-N','IIB'],
 ['Type III','Rated exterior, one hour','III one-hour','III one-hour','IIIA'],
 ['Type III','Rated exterior, unrated','III-N','III-N','IIIB'],
 ['Type IV','Heavy timber','IV H.T.','IV H.T.','IV-HT'],
 ['Type IV','Tall mass timber','','','IV-A, IV-B, IV-C',9],
 ['Type V','Any material, one hour','V one-hour','V one-hour','VA'],
 ['Type V','Any material, unrated','V-N','V-N','VB']
];
const ICC = 'https://www.iccsafe.org/about/periodicals-and-newsroom/california-strengthens-resiliency-with-adoption-of-2024-international-wildland-urban-interface-code';
const notes = [ /* [year, source flag, title, what changed, url] */
 [1989,'s','First statewide triennial edition','Title 24 published in full every three years from here, on UBC 1988.',DGS],
 [1995,'a','Occupancy letters reorganized','The 1994 UBC split the old B group into B, F, M and S, and old M (garages, sheds) became U. M now means retail: read old permits with care.',''],
 [2001,'s','No 2004 edition','The 2001 edition stayed in force until the 2007 edition took effect in 2008.',DGS],
 [2007,'s','UBC gives way to IBC','Construction types renamed (III one-hour to IIIA, V-N to VB and so on). Sprinklers now drive much more of height, area and exiting.','https://www.cityofvacaville.gov/Home/ShowDocument?id=224'],
 [2007,'s','California-only groups','R-3.1 (small care homes) and L (laboratory suites) sit on top of the IBC. R-2.1 shows up from the 2010 volume.',''],
 [2010,'s','Home sprinklers and CALGreen','First California Residential Code: sprinklers in new houses and townhouses from Jan 1, 2011. CALGreen becomes mandatory.','https://www.hcd.ca.gov/sites/default/files/docs/building-standards/ib-2010-04.pdf'],
 [2013,'s','Accessibility rewritten','Chapter 11B reorganized to follow the ADA format. Older section numbers no longer exist.','https://www.buildingincalifornia.com/wp-content/uploads/2014/02/SCC-Overview-2014-California-Building-Code-Changes.pdf'],
 [2016,'s','Small storage and change of use','Accessory storage under 100 sq ft takes the occupancy it serves. A change of use with the same occupancy needs a new certificate of occupancy.','https://www.placer.ca.gov/DocumentCenter/View/3020/2016-California-Building-Code-Changes-PDF'],
 [2019,'s','Tall mass timber, early','Types IV-A (18 stories), IV-B (12) and IV-C (9) usable from Jul 1, 2021 by supplement.','https://www.dgs.ca.gov/en/BSC/Resources/2022-Title-24-California-Code-Changes/Tall-Wood-Mass-Timber'],
 [2010,'s','I-1 dropped, R-2.1 takes over','The 2010 volume marks Group I-1 "Not used" and points to R-2.1, the California group for 24-hour supervised care.','','2010|note-I-1'],
  [2019,'s','R-2.2 added','A residential group for community-located facilities run by the state corrections department.','','2019|R-2.2'],
  [2025,'s','I-2.1 gone','The 2025 volume lists Institutional as I-2, I-3 and I-4 only.','','2025|note-I-2.1'],
  [2022,'s','I-2.1 on the way out','The 2022 volume still lists I-2.1; it was not found in the 2025 scan. New flammable gas categories in H. Confirm the adopted text.','https://www.dgs.ca.gov/BSC/Resources/2022-Title-24-California-Code-Changes'],
 [2025,'s','Wildfire rules move out','Chapter 7A is replaced by the new Part 7 Wildland-Urban Interface Code, effective Jan 1, 2026.',ICC]
].map(n => ({ year: n[0], src: n[1], title: n[2], text: n[3], url: n[4], ev: n[5] }));
return { editions, ubc, occupancy, construction, notes, dgs: DGS };
})();
