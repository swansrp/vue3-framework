<template>
  <!-- 贴底切换器·右弹级联清单（2026-11-29 用户拍板「向右级联 不要平铺树」）：
       递归组件——本层条目里带下级的继续向右级联（嵌套 hover a-dropdown，teleport
       不受上层 overflow 裁剪），叶子直接点击；点击语义由 LeftNav.onPickEntry 统一
       （叶子=直达，目录=首个叶子），本组件只负责「展示＋向上冒泡选中」。 -->
  <div class="ln-switcher-flyout">
    <div
      v-if="title"
      class="ln-switcher-flyout__head"
    >
      {{ title }}
    </div>
    <template
      v-for="node in nodes"
      :key="String(node.key ?? node.path)"
    >
      <a-dropdown
        v-if="node.children && node.children.length > 0"
        :trigger="['hover']"
        :placement="('rightTop' as any)"
        overlay-class-name="ln-switcher-flyout-dropdown"
      >
        <div
          class="ln-switcher-panel__subitem ln-switcher-panel__subitem--dir"
          :title="titleOf(node)"
          @click="emitPick(node)"
        >
          <span class="ln-switcher-panel__subitem-icon">
            <Icon
              v-if="iconOf(node)"
              :icon="iconOf(node)"
            />
          </span>
          <span class="ln-switcher-panel__subitem-label">{{ titleOf(node) }}</span>
          <RightOutlined class="ln-switcher-panel__item-arrow" />
        </div>
        <template #overlay>
          <SwitcherCascadeList
            :nodes="node.children"
            :title="titleOf(node)"
            @pick="emitPick"
          />
        </template>
      </a-dropdown>
      <div
        v-else
        class="ln-switcher-panel__subitem"
        :class="{ 'is-active': isActive(node) }"
        :title="titleOf(node)"
        @click="emitPick(node)"
      >
        <span class="ln-switcher-panel__subitem-icon">
          <Icon
            v-if="iconOf(node)"
            :icon="iconOf(node)"
          />
        </span>
        <span class="ln-switcher-panel__subitem-label">{{ titleOf(node) }}</span>
      </div>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { RightOutlined } from '@ant-design/icons-vue'

import pinia from '@/framework/store'
import { useNavigationStore } from '@/framework/store/navigation'

// 递归自引用：script setup 下以文件名组件名直接使用（Vue SFC 内置支持）
defineOptions({ name: 'SwitcherCascadeList' })

const props = defineProps<{
  /** 本层条目（模块首层或任一目录的 children） */
  nodes: any[]
  /** 清单头标题（所属模块/目录名） */
  title?: string
}>()

const emit = defineEmits<{ (e: 'pick', node: any): void }>()

const navigationStore = useNavigationStore(pinia)

const titleOf = (n: any) => n?.meta?.title || n?.title || n?.name || ''
const iconOf = (n: any) => n?.icon || n?.meta?.icon || ''
const emitPick = (n: any) => emit('pick', n)

/** 叶子高亮：即当前激活条目 */
const isActive = (node: any) =>
  String(node.key ?? node.path) === String(navigationStore.activeLeftNavKey)
</script>

<style scoped>
/* ====== 右弹级联清单：与主面板同观感族（elevated 面＋边框＋投影） ======
   注意：本组件独立 scoped——子条目/箭头样式在此自带，不依赖 LeftNav 的 scoped 规则 */
.ln-switcher-flyout {
  min-width: 190px;
  max-height: min(56vh, 480px);
  overflow-y: auto;
  overflow-x: hidden;
  /* 跟随侧栏面（同主面板）：深侧栏主题＝深蓝清单，浅侧栏主题自动浅面 */
  background: linear-gradient(rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0.04)), var(--left-nav-bg);
  border: 1px solid var(--nav-line, rgba(255, 255, 255, 0.08));
  border-radius: 10px;
  box-shadow: var(--shadow-lg, 0 6px 20px rgba(26, 99, 168, 0.16));
  padding: 6px;
}

.ln-switcher-flyout__head {
  position: relative;
  margin-bottom: 4px;
  padding: 7px 10px 8px 20px;
  font-size: 12px;
  font-weight: 550;
  /* 2026-11-29 用户「代表当前父节点的那个文字的蓝色也不好看」：父节点名近白，
     湖蓝只留 3px 小竖条标识层级 */
  color: var(--ln-text-strong);
  border-bottom: 1px solid var(--nav-line, rgba(255, 255, 255, 0.08));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ln-switcher-flyout__head::before {
  content: '';
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 10px;
  border-radius: 2px;
  background: var(--ln-accent, #1a63a8);
}

.ln-switcher-flyout::-webkit-scrollbar {
  width: 5px;
}

.ln-switcher-flyout::-webkit-scrollbar-thumb {
  background: var(--nav-toggle-arrow, rgba(255, 255, 255, 0.35));
  border-radius: 3px;
}

.ln-switcher-flyout::-webkit-scrollbar-track {
  background: transparent;
}

/* 条目（叶子/目录共用基底）：面浮层文字随 --bg-elevated 面，不吃侧栏 --ln-* */
.ln-switcher-panel__subitem {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 1px 2px 1px 0;
  padding: 7px 10px;
  border-radius: 8px;
  font-size: 13px;
  /* 跟侧栏面：文字回归侧栏调色板 */
  color: var(--ln-text);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.ln-switcher-panel__subitem:hover {
  background: var(--nav-bg-hover, rgba(255, 255, 255, 0.08));
  color: var(--ln-text-strong);
}

/* 当前叶子：白纱底＋近白字＋湖蓝左指示条（同主面板当前模块行语言） */
.ln-switcher-panel__subitem.is-active {
  background: var(--nav-bg-hover, rgba(255, 255, 255, 0.08));
  color: var(--ln-text-strong);
  font-weight: 550;
}

.ln-switcher-panel__subitem.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 14px;
  border-radius: 0 3px 3px 0;
  background: var(--ln-accent, #1a63a8);
}

.ln-switcher-panel__subitem-icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 16px;
  font-size: 13px;
}

.ln-switcher-panel__subitem-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 目录行右箭头：还有下级、继续向右级联的标识 */
.ln-switcher-panel__item-arrow {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  font-size: 10px;
  color: var(--nav-toggle-arrow, rgba(255, 255, 255, 0.35));
  transition: color 0.15s;
}

.ln-switcher-panel__subitem--dir:hover .ln-switcher-panel__item-arrow {
  color: var(--ln-accent, #1a63a8);
}
</style>
