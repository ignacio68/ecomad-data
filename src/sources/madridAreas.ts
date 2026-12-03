// Official district and neighborhood codes of Madrid. Names are compared
// without accents or case, since sources spell them both ways.
const normalizeName = (name: string) =>
	name.normalize('NFD').replace(/\p{M}/gu, '').trim().toUpperCase()

const DISTRICTS: ReadonlyArray<{
	code: string
	name: string
	neighborhoods: Readonly<Record<string, string>>
}> = [
	{
		code: '01',
		name: 'CENTRO',
		neighborhoods: {
			PALACIO: '011',
			EMBAJADORES: '012',
			CORTES: '013',
			JUSTICIA: '014',
			UNIVERSIDAD: '015',
			SOL: '016',
		},
	},
	{
		code: '02',
		name: 'ARGANZUELA',
		neighborhoods: {
			IMPERIAL: '021',
			ACACIAS: '022',
			CHOPERA: '023',
			LEGAZPI: '024',
			DELICIAS: '025',
			'PALOS DE LA FRONTERA': '026',
			ATOCHA: '027',
		},
	},
	{
		code: '03',
		name: 'RETIRO',
		neighborhoods: {
			PACIFICO: '031',
			ADELFAS: '032',
			ESTRELLA: '033',
			IBIZA: '034',
			'LOS JERONIMOS': '035',
			'NINO JESUS': '036',
		},
	},
	{
		code: '04',
		name: 'SALAMANCA',
		neighborhoods: {
			RECOLETOS: '041',
			GOYA: '042',
			'FUENTE DEL BERRO': '043',
			GUINDALERA: '044',
			LISTA: '045',
			CASTELLANA: '046',
		},
	},
	{
		code: '05',
		name: 'CHAMARTIN',
		neighborhoods: {
			'EL VISO': '051',
			PROSPERIDAD: '052',
			'CIUDAD JARDIN': '053',
			HISPANOAMERICA: '054',
			'NUEVA ESPANA': '055',
			CASTILLA: '056',
		},
	},
	{
		code: '06',
		name: 'TETUAN',
		neighborhoods: {
			'BELLAS VISTAS': '061',
			'CUATRO CAMINOS': '062',
			CASTILLEJOS: '063',
			ALMENARA: '064',
			VALDEACEDERAS: '065',
			BERRUGUETE: '066',
		},
	},
	{
		code: '07',
		name: 'CHAMBERI',
		neighborhoods: {
			GAZTAMBIDE: '071',
			ARAPILES: '072',
			TRAFALGAR: '073',
			ALMAGRO: '074',
			'RIOS ROSAS': '075',
			VALLEHERMOSO: '076',
		},
	},
	{
		code: '08',
		name: 'FUENCARRAL-EL PARDO',
		neighborhoods: {
			'EL PARDO': '081',
			FUENTELARREINA: '082',
			PENAGRANDE: '083',
			PILAR: '084',
			'LA PAZ': '085',
			VALVERDE: '086',
			MIRASIERRA: '087',
			'EL GOLOSO': '088',
		},
	},
	{
		code: '09',
		name: 'MONCLOA-ARAVACA',
		neighborhoods: {
			'CASA DE CAMPO': '091',
			ARGUELLES: '092',
			'CIUDAD UNIVERSITARIA': '093',
			VALDEZARZA: '094',
			VALDEMARIN: '095',
			'EL PLANTIO': '096',
			ARAVACA: '097',
		},
	},
	{
		code: '10',
		name: 'LATINA',
		neighborhoods: {
			'LOS CARMENES': '101',
			'PUERTA DEL ANGEL': '102',
			LUCERO: '103',
			ALUCHE: '104',
			CAMPAMENTO: '105',
			'CUATRO VIENTOS': '106',
			AGUILAS: '107',
		},
	},
	{
		code: '11',
		name: 'CARABANCHEL',
		neighborhoods: {
			COMILLAS: '111',
			OPANEL: '112',
			'SAN ISIDRO': '113',
			'VISTA ALEGRE': '114',
			'PUERTA BONITA': '115',
			BUENAVISTA: '116',
			ABRANTES: '117',
		},
	},
	{
		code: '12',
		name: 'USERA',
		neighborhoods: {
			ORCASITAS: '121',
			ORCASUR: '122',
			'SAN FERMIN': '123',
			ALMENDRALES: '124',
			MOSCARDO: '125',
			ZOFIO: '126',
			PRADOLONGO: '127',
		},
	},
	{
		code: '13',
		name: 'PUENTE DE VALLECAS',
		neighborhoods: {
			ENTREVIAS: '131',
			'SAN DIEGO': '132',
			'PALOMERAS BAJAS': '133',
			'PALOMERAS SURESTE': '134',
			PORTAZGO: '135',
			NUMANCIA: '136',
		},
	},
	{
		code: '14',
		name: 'MORATALAZ',
		neighborhoods: {
			PAVONES: '141',
			HORCAJO: '142',
			MARROQUINA: '143',
			'MEDIA LEGUA': '144',
			FONTARRON: '145',
			VINATEROS: '146',
		},
	},
	{
		code: '15',
		name: 'CIUDAD LINEAL',
		neighborhoods: {
			VENTAS: '151',
			'PUEBLO NUEVO': '152',
			QUINTANA: '153',
			'LA CONCEPCION': '154',
			'SAN PASCUAL': '155',
			'SAN JUAN BAUTISTA': '156',
			COLINA: '157',
			ATALAYA: '158',
			COSTILLARES: '159',
		},
	},
	{
		code: '16',
		name: 'HORTALEZA',
		neighborhoods: {
			PALOMAS: '161',
			PIOVERA: '162',
			CANILLAS: '163',
			'PINAR DEL REY': '164',
			'APOSTOL SANTIAGO': '165',
			VALDEFUENTES: '166',
		},
	},
	{
		code: '17',
		name: 'VILLAVERDE',
		neighborhoods: {
			'VILLAVERDE ALTO - CASCO HISTORICO DE VILLAVERDE': '171',
			'SAN CRISTOBAL': '172',
			BUTARQUE: '173',
			'LOS ROSALES': '174',
			ANGELES: '175',
		},
	},
	{
		code: '18',
		name: 'VILLA DE VALLECAS',
		neighborhoods: {
			'CASCO HISTORICO DE VALLECAS': '181',
			'SANTA EUGENIA': '182',
			'ENSANCHE DE VALLECAS': '183',
		},
	},
	{
		code: '19',
		name: 'VICALVARO',
		neighborhoods: {
			'CASCO HISTORICO DE VICALVARO': '191',
			VALDEBERNARDO: '192',
			VALDERRIVAS: '193',
			'EL CANAVERAL': '194',
		},
	},
	{
		code: '20',
		name: 'SAN BLAS-CANILLEJAS',
		neighborhoods: {
			SIMANCAS: '201',
			HELLIN: '202',
			AMPOSTA: '203',
			ARCOS: '204',
			ROSAS: '205',
			REJAS: '206',
			CANILLEJAS: '207',
			'EL SALVADOR': '208',
		},
	},
	{
		code: '21',
		name: 'BARAJAS',
		neighborhoods: {
			'ALAMEDA DE OSUNA': '211',
			AEROPUERTO: '212',
			'CASCO HISTORICO DE BARAJAS': '213',
			TIMON: '214',
			CORRALEJOS: '215',
		},
	},
]

const DISTRICT_BY_NAME = new Map(
	DISTRICTS.map(district => [normalizeName(district.name), district]),
)

export const districtCodeOf = (name: string) =>
	DISTRICT_BY_NAME.get(normalizeName(name))?.code ?? null

export const neighborhoodCodeOf = (districtName: string, name: string) =>
	DISTRICT_BY_NAME.get(normalizeName(districtName))?.neighborhoods[
		normalizeName(name)
	] ?? null
