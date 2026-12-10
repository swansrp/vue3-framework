<template>
  <!--顶部导航菜单支持多级菜单-->
  <a-menu
    v-model:selected-keys="keys.selectedKeys"
    :items="menuItems"
    mode="horizontal"
    @select="selectNav"
  />
</template>

<script lang="ts" setup>
import * as Icons from '@ant-design/icons-vue'

import { LocationQueryRaw } from 'vue-router'

import { NavListType } from '../type'

import { getQueryObject } from '@/framework/network/utils'
import router from '@/framework/router'
import pinia from '@/framework/store'
import { useNavigationStore } from '@/framework/store/navigation'
import { useRouteStore } from '@/framework/store/route'
import { SYSTEM_MANAGE_MENU_TITLE } from '@/framework/utils/constant'

const navigationStore = useNavigationStore(pinia)
const routeStore = useRouteStore(pinia)
// 本组件中，使用接口返回的path字段作为a-menu组件的key
// 因为path会被用于leftNav和HistoryTab等组件，用于当前顶部导航的判断
const iconMap: Record<string, any> = Icons

// 自动计算选中状态，响应式驱动，无需watch
const selectedKeys = computed({
  get: () => {
    // 根据旧版本逻辑：
    // - 根路径时使用 topNavPath
    // - 非根路径时使用 currentRoutePath(完整路径)
    const currentRoutePath = routeStore.currentRoutePath
    const activeTopNavPath = navigationStore.activeTopNavPath
    
    // 如果是根路径，使用 activeTopNavPath
    if (currentRoutePath === '' || currentRoutePath === '/') {
      return activeTopNavPath ? [activeTopNavPath] : []
    }
    
    // 非根路径：使用完整路径(支持子菜单高亮)
    return [currentRoutePath]
  },
  set: (_value: string[]) => {
    // Ant Design Menu 会在用户点击时尝试设置这个值
    // 我们忽略它，因为状态由路由自动计算
  }
})

// 直接使用 computed 作为 v-model 的值，不再包装
const keys = reactive({
  selectedKeys: selectedKeys
})

// 转换后的菜单项数据，用于a-menu渲染
// "系统管理"不在顶部菜单栏显示，入口移至用户区齿轮下拉
const menuItems = computed(() => {
  return routeStore.dynamicRoute
    .filter(item => (item.meta?.title || item.title || item.name) !== SYSTEM_MANAGE_MENU_TITLE)
    .map(item => convertToMenuItem(item))
})

/**
 * 将NavListType转换为Ant Design Vue菜单项格式
 */
const convertToMenuItem = (item: NavListType, parentPaths: string[] = []) => {
  const fullPathArray = [...parentPaths, item.path || '']
  const fullPath = fullPathArray.join('/').replace(/\/\/+/g, '/') // 用 / 拼接并去掉重复 //
  const menuItem: any = {
    key: fullPath,
    path: fullPath, // ✅ 保留完整路径以便跳转
    label: item.meta?.title || item.title || item.name || '未命名',
    title: item.meta?.title || item.title || item.name || '未命名'
  }

  const loadIcon = (name: string) => {
    try {
      const IconComp = iconMap[name]
      return IconComp ? h(IconComp) : null
    } catch (e) {
      console.warn('icon not found:', name, e)
      return null
    }
  }

  // 处理图标
  if (item.icon) {
    try {
      const IconComp = loadIcon(item.icon)
      menuItem.icon = () => (IconComp ? h(IconComp) : null)
    } catch (e) {
      console.warn(`无法解析图标: ${ item.icon }`, e)
    }
  }

  // 处理子菜单（顶层外链子系统菜单同样保留下拉，子项点击在新页签直达对应页面）
  if (item.children && item.children.length > 0) {
    menuItem.children = item.children.map(child => convertToMenuItem(child, fullPathArray))
  }
  menuItem.onTitleClick = () => clickNav(fullPath, menuItem.children)

  return menuItem
}

// 获取某顶层菜单下第一个叶子节点的完整路径（用于子系统落地页）
const getFirstLeafPath = (topPath: string): string => {
  const topNode = routeStore.dynamicRoute.find(node => node.path === topPath)
  if (!topNode) return topPath
  let node: NavListType = topNode
  const pathArray = [topPath]
  while (node.children && node.children.length > 0) {
    node = node.children[0]
    pathArray.push(node.path)
  }
  return pathArray.join('/')
}

// 菜单「路由参数」→ 路由 query（口径与 LeftNav 各腿一致）：未配参数的菜单解析为 {}，行为不变
const menuQuery = (fullPath: string): LocationQueryRaw => {
  const queryStr = routeStore.dynamicRouteMap[fullPath]?.query
  return (queryStr ? getQueryObject(queryStr) : {}) as LocationQueryRaw
}

const clickNav = (path: any, children: any) => {
  let child = children[0] || {}
  while (isNotEmpty(child.children)) {
    child = child.children[0]
  }
  if (path.split('/').length === 1 && isNotEmpty(child)) {
    const leafPath = String(child.path || '')
    const query = menuQuery(leafPath)
    if (routeStore.routePathIsFrameMap[path]) {
      // 顶层外链(子系统)菜单：新页签落地到第一个子页面
      const routeUrl = router.resolve({ path: `/${ leafPath }`, query })
      window.open(routeUrl.href, '_blank')
    } else {
      router.push({ path: `/${ leafPath }`, query })
    }
  }
}

const selectNav = (obj: any) => {
  // 添加安全检查
  if (!obj || !obj.key) {
    console.warn('selectNav: obj or obj.key is undefined', obj)
    return
  }
  
  const selectedKey = obj.key
  const fullPath = '/' + selectedKey
  
  // 使用完整路径判断是否为外链
  const fullPathForFrame = fullPath.startsWith('/') ? fullPath.substring(1) : fullPath
  const isFrame = routeStore.routePathIsFrameMap[fullPathForFrame]
  
  if (isFrame) {
    // 仅当叶子外链属于当前激活的顶部导航时同步高亮(外链不产生路由变化，需手动点亮)；
    // 跨顶部导航点外链一律新开页签，不得改写本页导航状态——leftNav 列表由 activeTopNavPath 派生，改写会整列换源
    if (selectedKey.includes('/') && selectedKey.split('/')[0] === navigationStore.activeTopNavPath) {
      const node = routeStore.dynamicRouteMap[fullPathForFrame]
      if (node && node.key) {
        navigationStore.setActiveLeftNav(node.key, [])
      }
    }
    
    // 打开外链
    const urlArray = fullPath.split('http')
    if(urlArray.length > 1) {
      const routeUrl = fullPath.substring(urlArray[0].length)
      window.open(routeUrl, '_blank')
    } else {
      // 顶层外链(子系统)菜单：新页签落地到其第一个子页面；叶子外链仍打开自身
      const targetPath = selectedKey.includes('/') ? fullPath : `/${ getFirstLeafPath(fullPathForFrame) }`
      const routeUrl = router.resolve({ path: targetPath, query: menuQuery(targetPath.substring(1)) })
      window.open(routeUrl.href, '_blank')
    }
  } else {
    // 所属顶层菜单为外链(子系统)：其下拉子项在新页签直达对应页面，原页签状态不动
    const topSegment = selectedKey.split('/')[0]
    const query = menuQuery(fullPathForFrame)
    if (routeStore.routePathIsFrameMap[topSegment]) {
      const routeUrl = router.resolve({ path: fullPath, query })
      window.open(routeUrl.href, '_blank')
    } else {
      // 普通导航：只负责跳转，状态由路由守卫同步
      router.push({ path: fullPath, query })
    }
  }
}



</script>
<style scoped>
* {
  user-select: none;
}

/* 顶部菜单容器 */
:global(.ant-menu.ant-menu-horizontal) {
  line-height: 50px !important;
  background: transparent !important;
  border-bottom: none !important;
  padding: 0 var(--space-xl) !important;
  box-shadow: none !important;
  position: relative !important;
  z-index: 10 !important;
  display: flex !important;
}

/* 顶部菜单项基础样式 — 精致药丸造型 */
:global(.ant-menu.ant-menu-horizontal > .ant-menu-item),
:global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu) {
  margin: 9px 3px !important;
  border-radius: 16px !important;
  background: var(--topnav-item-bg) !important;
  box-shadow: none !important;
  transition: all var(--transition-fast) !important;
  position: relative !important;
  height: 32px !important;
  line-height: 32px !important;
  border: none !important;
  padding: 0 14px !important;
  color: var(--topnav-text) !important;
  font-weight: 400 !important;
  font-size: 14px !important;
}

/* 悬停效果：背景色加深 */
:global(.ant-menu.ant-menu-horizontal > .ant-menu-item:hover),
:global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu:hover),
:global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu-active) {
  background: var(--accent-soft) !important;
  color: var(--accent) !important;
}

/* 激活状态：强调色背景 + 微边框 */
:global(.ant-menu.ant-menu-horizontal > .ant-menu-item-selected),
:global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu-selected) {
  background: var(--accent-soft) !important;
  color: var(--accent) !important;
  font-weight: 500 !important;
  box-shadow: inset 0 0 0 1px var(--accent-mid) !important;
}

/* 隐藏 Ant Design 默认底部边框 */
:global(.ant-menu.ant-menu-horizontal > .ant-menu-item-selected::after),
:global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu-selected::after),
:global(.ant-menu.ant-menu-horizontal > .ant-menu-item::after),
:global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu::after) {
  display: none !important;
  border-bottom: none !important;
}

/* submenu 标题 */
:global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu .ant-menu-submenu-title) {
  padding: 0 !important;
  color: inherit !important;
}

/* 下拉菜单容器 */
:global(.ant-menu-submenu-popup) {
  background: var(--bg-elevated) !important;
  border-radius: var(--radius-lg) !important;
  box-shadow: var(--shadow-lg) !important;
  border: 1px solid var(--border-subtle) !important;
  margin-top: 4px !important;
  overflow: hidden !important;
}

:global(.ant-menu-submenu-popup .ant-menu) {
  padding: 4px !important;
  background: transparent !important;
}

/* 下拉菜单项 */
:global(.ant-menu-submenu-popup .ant-menu-item) {
  margin: 2px 4px !important;
  border-radius: var(--radius-sm) !important;
  padding: 0 var(--space-lg) !important;
  height: 36px !important;
  line-height: 36px !important;
  color: var(--topnav-text) !important;
  transition: all var(--transition-fast) !important;
  font-weight: 400 !important;
  font-size: 14px !important;
  width: 100% !important;
}

:global(.ant-menu-submenu-popup .ant-menu-submenu .ant-menu-submenu-title) {
  margin: 2px 4px !important;
  border-radius: var(--radius-sm) !important;
  padding: 0 var(--space-lg) !important;
  height: 36px !important;
  line-height: 36px !important;
  color: var(--topnav-text) !important;
  transition: all var(--transition-fast) !important;
  font-weight: 400 !important;
  font-size: 14px !important;
  width: 100% !important;
}

:global(.ant-menu-submenu-popup .ant-menu-item:hover),
:global(.ant-menu-submenu-popup .ant-menu-submenu-title:hover) {
  background: var(--accent-soft) !important;
  color: var(--accent) !important;
}

:global(.ant-menu-submenu-popup .ant-menu-item-selected) {
  background: var(--accent-soft) !important;
  color: var(--accent) !important;
  font-weight: 500 !important;
  box-shadow: inset 3px 0 0 var(--topnav-dropdown-selected-indicator) !important;
}

/* 响应式 */
@media (max-width: 768px) {
  :global(.ant-menu.ant-menu-horizontal > .ant-menu-item),
  :global(.ant-menu.ant-menu-horizontal > .ant-menu-submenu) {
    padding: 0 var(--space-sm) !important;
    font-size: 13px !important;
  }
}
</style>