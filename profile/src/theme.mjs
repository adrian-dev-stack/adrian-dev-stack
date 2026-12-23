export const palettes = {
  github: {
    light: {
      bg: '#F6F8FA',
      border: '#D1D9E0',
      ink: '#1F2328',
      muted: '#59636E',
      cells: ['#EAEFF3', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
      shine: '#C6F7D0',
      avatar: ['#0D1117', '#1B4721', '#216E39', '#2DA44E', '#56D364', '#9BE9A8', '#D3F7DA'],
    },
    dark: {
      bg: '#161B22',
      border: '#30363D',
      ink: '#F0F6FC',
      muted: '#8B949E',
      cells: ['#21262D', '#0E4429', '#006D32', '#26A641', '#39D353'],
      shine: '#A7F3B5',
      avatar: ['#0D1117', '#0E4429', '#196C2E', '#26A641', '#39D353', '#7EE787', '#D2FAD9'],
    },
  },
  rose: {
    light: {
      bg: '#FAFAFA',
      border: '#EED8E1',
      ink: '#251622',
      muted: '#745665',
      cells: ['#F5EAF0', '#FBC9D8', '#F886A7', '#EA346A', '#AA174D'],
      shine: '#FFBCD2',
      avatar: ['#350A20', '#730D34', '#A41446', '#EA346A', '#F76491', '#FC94B0', '#FFC6D6'],
    },
    dark: {
      bg: '#17131B',
      border: '#3F2636',
      ink: '#FAFAFA',
      muted: '#C2A7B5',
      cells: ['#2A1C28', '#592039', '#A62550', '#EA346A', '#FF82A8'],
      shine: '#FFD4E4',
      avatar: ['#411128', '#671632', '#A62550', '#EA346A', '#FF739C', '#FFA5BE', '#FFDDE9'],
    },
  },
  emerald: {
    light: {
      bg: '#FAFAFA',
      border: '#D5EBD9',
      ink: '#13241B',
      muted: '#4E6B5B',
      cells: ['#EAF4EC', '#BCE8C8', '#69D18D', '#1EA959', '#11743D'],
      shine: '#B9F6CD',
      avatar: ['#0A2E1A', '#12542F', '#187B43', '#1EA959', '#4EC97E', '#8CE0AA', '#C6F2D6'],
    },
    dark: {
      bg: '#111815',
      border: '#223D30',
      ink: '#FAFAFA',
      muted: '#9FB9AB',
      cells: ['#1A2921', '#1A4D33', '#1F804B', '#27B866', '#6EE7A0'],
      shine: '#CCF8DD',
      avatar: ['#0E3320', '#165533', '#1F804B', '#27B866', '#5BD68E', '#97E8B8', '#D3F7E2'],
    },
  },
  cyan: {
    light: {
      bg: '#FAFAFA',
      border: '#D3E8EE',
      ink: '#132129',
      muted: '#4E6775',
      cells: ['#EAF3F6', '#BBE5F0', '#63C5DF', '#0EA5C6', '#0B6F8A'],
      shine: '#B8EEFA',
      avatar: ['#092935', '#0D4E63', '#0D7490', '#0EA5C6', '#4AC3DE', '#8EDBEF', '#C9EFF8'],
    },
    dark: {
      bg: '#11161C',
      border: '#213947',
      ink: '#FAFAFA',
      muted: '#9FB5C2',
      cells: ['#19252E', '#164559', '#147799', '#1BB2D8', '#6CE0FA'],
      shine: '#CCF4FE',
      avatar: ['#0E2F3D', '#135069', '#147799', '#1BB2D8', '#52CBE8', '#92E1F4', '#D2F5FC'],
    },
  },
  violet: {
    light: {
      bg: '#FAFAFA',
      border: '#E3D9F0',
      ink: '#1E1629',
      muted: '#645578',
      cells: ['#F1ECF8', '#D8C5F7', '#AC85F0', '#7C3AED', '#5421B5'],
      shine: '#DEC9FF',
      avatar: ['#230E4A', '#431887', '#5E24BD', '#7C3AED', '#9D6AF2', '#C1A1F7', '#E1D2FB'],
    },
    dark: {
      bg: '#15121D',
      border: '#34264A',
      ink: '#FAFAFA',
      muted: '#B5A6CA',
      cells: ['#231B33', '#42256E', '#6731B8', '#8B5CF6', '#BA9BFF'],
      shine: '#E2D4FF',
      avatar: ['#2B1654', '#462285', '#6731B8', '#8B5CF6', '#A784F8', '#C6B0FA', '#E5DAFD'],
    },
  },
  amber: {
    light: {
      bg: '#FAFAFA',
      border: '#EFE1CE',
      ink: '#261C12',
      muted: '#73604B',
      cells: ['#F7F0E6', '#F8DBA8', '#F2B44D', '#D97706', '#9A4E04'],
      shine: '#FDE4B4',
      avatar: ['#3D1E03', '#6E3705', '#A35305', '#D97706', '#EE9C36', '#F6C077', '#FBE0B8'],
    },
    dark: {
      bg: '#1A1611',
      border: '#423320',
      ink: '#FAFAFA',
      muted: '#C4B39D',
      cells: ['#2B2318', '#573B17', '#996014', '#E58E12', '#FFC257'],
      shine: '#FFE4AD',
      avatar: ['#3D260A', '#69400F', '#996014', '#E58E12', '#F2AD44', '#F8CC84', '#FDE7C2'],
    },
  },
};

export function resolvePalette(themeName = 'rose', mode = 'light') {
  const family = palettes[themeName] ?? palettes.rose;
  return family[mode === 'dark' ? 'dark' : 'light'];
}
