/**
 * Visual Drag & Drop Page Builder Types
 * Core JSON tree component schema, responsive styling, and page metadata.
 */

export type Breakpoint = 'desktop' | 'tablet' | 'mobile';

export interface BreakpointDimensions {
  width: number;
  label: string;
}

export const BREAKPOINT_CONFIG: Record<Breakpoint, BreakpointDimensions> = {
  desktop: { width: 1440, label: 'Desktop (1440px)' },
  tablet: { width: 768, label: 'Tablet (768px)' },
  mobile: { width: 390, label: 'Mobile (390px)' },
};

export interface FrameDimension {
  id: string;
  name: string;
  width: number;
  height: number;
  aspectRatio: string;
  category: Breakpoint;
}

export const FRAME_PRESETS: FrameDimension[] = [
  { id: 'desktop-1440', name: 'Desktop (16:10)', width: 1440, height: 900, aspectRatio: '16:10', category: 'desktop' },
  { id: 'desktop-1920', name: 'Desktop 1080p (16:9)', width: 1920, height: 1080, aspectRatio: '16:9', category: 'desktop' },
  { id: 'laptop-1280', name: 'Laptop (16:10)', width: 1280, height: 800, aspectRatio: '16:10', category: 'desktop' },
  { id: 'tablet-768', name: 'Tablet', width: 768, height: 1024, aspectRatio: '3:4', category: 'tablet' },
  { id: 'mobile-390', name: 'Mobile', width: 390, height: 844, aspectRatio: '9:19.5', category: 'mobile' },
];

export const DEFAULT_FRAME: FrameDimension = FRAME_PRESETS[0];

export type ElementCategory = 'basics' | 'layout' | 'content' | 'forms' | 'navigation';

/**
 * Container Elements can contain child elements.
 * Non-container elements (leaf nodes) reject nested children.
 */
export const CONTAINER_TYPES = ['section', 'container', 'columns', 'grid'] as const;
export type ContainerType = typeof CONTAINER_TYPES[number];

export function isContainerElement(type: string): boolean {
  return (CONTAINER_TYPES as readonly string[]).includes(type);
}

export interface StyleProperties {
  // Positioning & Dimensions
  position?: 'static' | 'relative' | 'absolute';
  left?: string;
  top?: string;
  right?: string;
  bottom?: string;
  width?: string;
  height?: string;
  minWidth?: string;
  maxWidth?: string;
  minHeight?: string;
  maxHeight?: string;
  zIndex?: number;

  // Display & Flex/Grid
  display?: 'block' | 'flex' | 'grid' | 'inline-block' | 'inline-flex' | 'none';
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly';
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch' | 'baseline';
  flexWrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  gap?: string;
  gridTemplateColumns?: string;
  aspectRatio?: string;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';

  // Spacing
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;

  // Typography
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string | number;
  fontStyle?: 'normal' | 'italic';
  lineHeight?: string;
  letterSpacing?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  color?: string;
  textDecoration?: string;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';

  // Background & Borders
  backgroundColor?: string;
  backgroundImage?: string;
  backgroundSize?: 'cover' | 'contain' | 'auto';
  backgroundPosition?: string;
  backgroundRepeat?: 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
  borderRadius?: string;
  borderWidth?: string;
  borderStyle?: 'none' | 'solid' | 'dashed' | 'dotted';
  borderColor?: string;

  // Effects & Transform
  boxShadow?: string;
  opacity?: number;
  overflow?: 'visible' | 'hidden' | 'scroll' | 'auto';
  transform?: string;
  cursor?: string;

  // Custom CSS escape hatch
  customCss?: string;
  [key: string]: any;
}

export interface ResponsiveStyles {
  desktop: StyleProperties;
  tablet?: Partial<StyleProperties>;
  mobile?: Partial<StyleProperties>;
}

export type LinkType = 'page' | 'anchor' | 'url' | 'email' | 'phone' | 'file';

export interface LinkDestination {
  type: LinkType;
  pageId?: string;
  anchor?: string;       // e.g. "pricing" or "#pricing"
  url?: string;          // external https://...
  email?: string;        // mailto:
  phone?: string;        // tel:
  fileUrl?: string;      // file download url
  target?: '_self' | '_blank';
}

export interface NavbarItem {
  id: string;
  label: string;
  link?: LinkDestination;
  href?: string;         // fallback / resolved
  children?: NavbarItem[];
  target?: '_self' | '_blank';
}

export interface ComponentNode {
  id: string;
  type: string;
  name: string;
  category: ElementCategory;
  props: Record<string, any>;
  children?: ComponentNode[];
  styles: ResponsiveStyles;
  bindings?: Record<string, string>; // e.g. { "content": "collection.title" }
  isLocked?: boolean;
  isHidden?: boolean;
}

export interface PageMeta {
  title: string;
  slug: string;
  description?: string;
  ogImage?: string;
  keywords?: string;
  canonicalUrl?: string;
}

export interface PageSettings {
  frame?: {
    presetId?: string;
    width: number;
    height: number;
    aspectRatio?: string;
  };
  zoomMode?: 'fit' | '100' | 'custom';
  [key: string]: any;
}

export interface PageJSONTree {
  version: string;
  root: ComponentNode;
  meta: PageMeta;
  settings?: PageSettings;
  customHeadCode?: string;
  customFooterCode?: string;
}

export type PageStatus = 'draft' | 'pending_review' | 'approved' | 'published';

export interface PageItem {
  id: string;
  title: string;
  slug: string;
  status: PageStatus;
  json_tree: PageJSONTree;
  seo_meta?: PageMeta;
  compiled_css?: string | null;
  css_hash?: string | null;
  data_origin?: string;
  author_id?: string;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PageRevision {
  id: string;
  page_id: string;
  revision_number: number;
  title: string;
  json_tree: PageJSONTree;
  compiled_css?: string | null;
  css_hash?: string | null;
  is_pinned?: boolean;
  created_by?: string;
  created_at: string;
  note?: string;
}

// Canvas & Pointer State Types
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AlignmentGuide {
  type: 'horizontal' | 'vertical';
  coordinate: number;
  start: number;
  end: number;
}

export type ResizeHandlePosition = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
