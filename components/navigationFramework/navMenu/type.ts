import { Key } from 'ant-design-vue/es/_util/type'

interface NavNodeType {
    id?: Key,
    pid?: Key,
    menuType?: number,
    title?: string,
    key?: string,
    icon?: string,
    path: string,
    query?: string,
    component?: any,
    /** 菜单原始 component 配置串(路由注册时 component 会被替换成 loader, 此字段保留原值供反查) */
    componentPath?: string,
    name?: string,
    meta?: Record<string, any>
}

interface NavListType extends NavNodeType {
    children?: Array<NavListType>,
}

export type { NavNodeType, NavListType }