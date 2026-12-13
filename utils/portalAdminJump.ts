import { getPortalConfig } from '@/framework/apis/portal/config'
import { resolveComponentKey, useRouteStore } from '@/framework/store/route'

/** 配置页组件在 import.meta.glob 里的模块键(与菜单 component 解析口径一致) */
const PORTAL_CONFIG_COMPONENT = '/src/framework/views/MainContent/PortalConfig/index.vue'
const DATASET_COMPONENT = '/src/framework/views/MainContent/dynamic/dataset/index.vue'
const MATRIX_COMPONENT = '/src/framework/views/MainContent/dynamic/forge/index.vue'

export interface AdminMenuTargets {
  /** Portal 配置页菜单路径(可有多个入口, 取第一个跳转, 全部用于"已在配置页"判定) */
  portalConfig: string[]
  /** 数据集配置页菜单路径 */
  dataset: string[]
  /** 矩阵(动态矩阵)配置页菜单路径 */
  matrix: string[]
}

export interface AdminJumpOption {
  key: 'dataset' | 'matrix' | 'portalConfig' | 'reportConfig'
  label: string
  /** dynamicRouteMap 的 key(不带前导 /) */
  path: string
  query: Record<string, string>
}

/**
 * 从当前账号的菜单树反查配置页入口。
 * 权限口径即「菜单可见」：没有配置页菜单就没有对应路由，入口不出现。
 */
export const findAdminMenuTargets = (): AdminMenuTargets => {
  const routeStore = useRouteStore()
  const targets: AdminMenuTargets = { portalConfig: [], dataset: [], matrix: [] }
  Object.entries(routeStore.dynamicRouteMap).forEach(([navPath, node]) => {
    const key = resolveComponentKey(node?.componentPath)
    if (!key) {
      return
    }
    if (key === PORTAL_CONFIG_COMPONENT) {
      targets.portalConfig.push(navPath)
    } else if (key === DATASET_COMPONENT) {
      targets.dataset.push(navPath)
    } else if (key === MATRIX_COMPONENT) {
      targets.matrix.push(navPath)
    }
  })
  return targets
}

const portalMetaCache = new Map<string, Promise<any>>()

/**
 * portal 元信息(dataMode/referenceId)：同一 portalName 只请求一次，失败缓存 null 不重试。
 * 运行态 /config 响应本就带这两个字段(SysPortal 全量字段)，与 pivot 加载列配置同一个接口。
 */
export const getPortalMeta = (portalName: string): Promise<any> => {
  if (!portalMetaCache.has(portalName)) {
    portalMetaCache.set(
      portalName,
      getPortalConfig(portalName).then(res => res?.payload || null).catch(() => null)
    )
  }
  return portalMetaCache.get(portalName)!
}