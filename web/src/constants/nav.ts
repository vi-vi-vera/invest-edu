export interface NavItem {
  label: string;
  path: string;
  wireframe: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: '首页', path: '/', wireframe: '8.2' },
  { label: '课程', path: '/course', wireframe: '8.3' },
  { label: '数据', path: '/data', wireframe: '8.4' },
  { label: '我的与复盘', path: '/review', wireframe: '8.6' },
];

export const APP_NAME = '理财入门台';
export const GLOBAL_DISCLAIMER = '本站为个人学习原型，内容不构成投资建议；市场有风险，投资需谨慎。';
