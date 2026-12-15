<template>
  <span
    v-if="options.length"
    :class="[
      'portal-admin-jump',
      { 'portal-admin-jump-floating': floating, 'portal-admin-jump-dark': theme === 'dark' }
    ]"
  >
    <a-tooltip :title="options.length > 1 ? '配置' : options[0].label">
      <a-dropdown
        v-if="options.length > 1"
        :trigger="['click']"
      >
        <a-button
          type="primary"
          shape="circle"
          size="middle"
          class="portal-admin-jump-btn"
        >
          <template #icon>
            <SettingOutlined />
          </template>
        </a-button>
        <template #overlay>
          <a-menu @click="onMenuClick">
            <a-menu-item
              v-for="option in options"
              :key="option.key"
            >
              {{ option.label }}
            </a-menu-item>
          </a-menu>
        </template>
      </a-dropdown>
      <a-button
        v-else
        type="primary"
        shape="circle"
        size="middle"
        class="portal-admin-jump-btn"
        @click="open(options[0])"
      >
        <template #icon>
          <SettingOutlined />
        </template>
      </a-button>
    </a-tooltip>
  </span>
</template>

<script lang="ts" setup>
import { SettingOutlined } from '@ant-design/icons-vue'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { AdminJumpOption, findAdminMenuTargets, getPortalMeta } from '@/framework/utils/portalAdminJump'

/**
 * 运行态报表页 → 配置页快捷入口(一颗裸齿轮图标, 无按钮底)。
 * 目标页从当前账号菜单树反查(路径不硬编码)；仅一个目标时点齿轮直达，多个目标时点开下拉选择。
 * 当前已身处配置页(含配置页内的预览弹层)时不渲染。
 */
const props = withDefaults(
  defineProps<{
    /** 当前页面使用的 sys_portal.name */
    portalName?: string
    /** 当前透视报表的 tableCode: 有值时 Portal 侧入口改为直达「报表配置」(自动选中该表) */
    tableCode?: string
    /** dark=深色外壳(标题条)内, light=浅色页 */
    theme?: 'dark' | 'light'
    /** 轻量悬浮形态(浅色透视页没有工具栏时使用) */
    floating?: boolean
  }>(),
  {
    portalName: '',
    tableCode: '',
    theme: 'light',
    floating: false
  }
)

const router = useRouter()

const targets = computed(() => findAdminMenuTargets())

/** 当前路由(去掉前导 /)，与 dynamicRouteMap 的 key 同口径 */
const currentNavPath = computed(() => router.currentRoute.value.path.replace(/^\//, ''))
const onConfigPage = computed(() => {
  const path = currentNavPath.value
  return [
    ...targets.value.portalConfig,
    ...targets.value.dataset,
    ...targets.value.matrix
  ].includes(path)
})

const meta = ref<any>(null)
let metaSeq = 0
const loadMeta = async () => {
  meta.value = null
  if (!props.portalName || (!targets.value.dataset.length && !targets.value.matrix.length)) {
    return
  }
  const seq = ++metaSeq
  const res = await getPortalMeta(props.portalName)
  if (seq === metaSeq) {
    meta.value = res
  }
}
watch(
  () => [props.portalName, targets.value.dataset.length, targets.value.matrix.length] as const,
  loadMeta,
  { immediate: true }
)

const options = computed<AdminJumpOption[]>(() => {
  const list: AdminJumpOption[] = []
  if (!props.portalName || onConfigPage.value) {
    return list
  }
  const target = targets.value
  const dataMode = String(meta.value?.dataMode || '').toUpperCase()
  const referenceId = meta.value?.referenceId
  // 数据侧配置：DATASET=数据集, MATRIX=动态矩阵, 各自对应 referenceId
  if (target.dataset.length && dataMode === 'DATASET' && referenceId) {
    list.push({ key: 'dataset', label: '数据集配置', path: target.dataset[0], query: { dataset: String(referenceId) } })
  }
  if (target.matrix.length && dataMode === 'MATRIX' && referenceId) {
    list.push({ key: 'matrix', label: '矩阵配置', path: target.matrix[0], query: { matrix: String(referenceId) } })
  }
  if (target.portalConfig.length) {
    // 透视页带 tableCode: 直达该表的「报表配置」(落页后自动选中该表); 普通 portal 页维持 Portal 配置
    if (props.tableCode) {
      list.push({
        key: 'reportConfig',
        label: '报表配置',
        path: target.portalConfig[0],
        query: { portalId: props.portalName, tableCode: props.tableCode }
      })
    } else {
      list.push({ key: 'portalConfig', label: 'Portal 配置', path: target.portalConfig[0], query: { portalId: props.portalName } })
    }
  }
  return list
})

/** 配置页统一新窗口打开, 不打断当前报表页 */
const open = (option: AdminJumpOption) => {
  const target = router.resolve({ path: `/${option.path}`, query: option.query })
  window.open(target.href, '_blank')
}
const onMenuClick = ({ key }: { key: string | number }) => {
  const option = options.value.find(item => item.key === key)
  if (option) {
    open(option)
  }
}
</script>

<style lang="less" scoped>
.portal-admin-jump {
  display: inline-flex;
  align-items: center;
}

/* 与工具栏其它圆形主按钮同款: 蓝底白图标、同尺寸同间距 */
.portal-admin-jump-btn {
  margin-left: 3px;
}

.portal-admin-jump-floating {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 20;
}
</style>