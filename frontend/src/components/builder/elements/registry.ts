import type { ComponentNode, ElementCategory } from '../../../types/builder';

export interface ElementDefinition {
  type: string;
  name: string;
  category: ElementCategory;
  description: string;
  defaultProps: Record<string, any>;
  defaultStyles: {
    desktop: Record<string, any>;
    tablet?: Record<string, any>;
    mobile?: Record<string, any>;
  };
}

export const MODERN_FONT_STACK = 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const ELEMENT_REGISTRY: Record<string, ElementDefinition> = {
  // -------------------------------------------------------------
  // BASICS
  // -------------------------------------------------------------
  heading: {
    type: 'heading',
    name: 'Heading',
    category: 'basics',
    description: 'Header text for titles and subtitles',
    defaultProps: {
      text: 'Create Compelling Experiences',
      level: 2,
    },
    defaultStyles: {
      desktop: {
        fontSize: '40px',
        lineHeight: '48px',
        fontWeight: '700',
        color: '#0a3d73',
        fontFamily: MODERN_FONT_STACK,
        textAlign: 'center',
        marginBottom: '0px',
      },
      tablet: {
        fontSize: '32px',
        lineHeight: '40px',
      },
      mobile: {
        fontSize: '26px',
        lineHeight: '34px',
      },
    },
  },

  text: {
    type: 'text',
    name: 'Paragraph Text',
    category: 'basics',
    description: 'Body text with modern sans-serif typography',
    defaultProps: {
      text: 'Visually compose high-impact layouts with responsive breakpoint overrides, freeform precision positioning, and direct CMS data binding.',
    },
    defaultStyles: {
      desktop: {
        fontSize: '16px',
        lineHeight: '26px',
        color: '#4a6382',
        fontFamily: MODERN_FONT_STACK,
        textAlign: 'center',
        maxWidth: '760px',
        marginBottom: '0px',
      },
      mobile: {
        fontSize: '15px',
        lineHeight: '24px',
      },
    },
  },

  button: {
    type: 'button',
    name: 'Action Button',
    category: 'basics',
    description: 'Clickable call-to-action button',
    defaultProps: {
      label: 'Get Started Now',
      link: null,
      variant: 'primary',
    },
    defaultStyles: {
      desktop: {
        backgroundColor: '#0b6bcb',
        color: '#ffffff',
        paddingTop: '12px',
        paddingBottom: '12px',
        paddingLeft: '28px',
        paddingRight: '28px',
        borderRadius: '8px',
        fontSize: '15px',
        lineHeight: '20px',
        fontWeight: '600',
        fontFamily: MODERN_FONT_STACK,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        cursor: 'pointer',
        boxShadow: '0 1px 2px 0 rgba(11, 107, 203, 0.2)',
      },
      mobile: {
        width: '100%',
      },
    },
  },

  image: {
    type: 'image',
    name: 'Image',
    category: 'basics',
    description: 'Responsive image with 16:9 ratio and rounded corners',
    defaultProps: {
      src: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
      alt: 'Analytics metrics dashboard showing real-time product performance',
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        maxWidth: '960px',
        aspectRatio: '16 / 9',
        borderRadius: '12px',
        objectFit: 'cover',
        overflow: 'hidden',
        boxShadow: '0 10px 25px -5px rgba(10, 61, 115, 0.1)',
      },
      mobile: {
        aspectRatio: '4 / 3',
        borderRadius: '8px',
      },
    },
  },

  video: {
    type: 'video',
    name: 'Video Player',
    category: 'basics',
    description: 'Embedded video player or MP4 stream',
    defaultProps: {
      src: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      controls: true,
      autoPlay: false,
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        maxWidth: '960px',
        aspectRatio: '16 / 9',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 10px 25px -5px rgba(10, 61, 115, 0.1)',
      },
    },
  },

  divider: {
    type: 'divider',
    name: 'Divider Line',
    category: 'basics',
    description: 'Subtle separator line between blocks',
    defaultProps: {
      thickness: '1px',
      variant: 'solid',
      color: '#cfe3f7',
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        maxWidth: '1200px',
        marginTop: '1.5rem',
        marginBottom: '1.5rem',
      },
    },
  },

  spacer: {
    type: 'spacer',
    name: 'Spacer',
    category: 'basics',
    description: 'Adjustable blank vertical spacing',
    defaultProps: {
      height: '32px',
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        height: '32px',
      },
    },
  },

  // -------------------------------------------------------------
  // LAYOUT
  // -------------------------------------------------------------
  section: {
    type: 'section',
    name: 'Section',
    category: 'layout',
    description: 'Full-width container with 80px padding and centered flex layout',
    defaultProps: {
      tag: 'section',
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        minHeight: '480px',
        paddingTop: '80px',
        paddingBottom: '80px',
        paddingLeft: '24px',
        paddingRight: '24px',
        backgroundColor: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '20px',
      },
      tablet: {
        minHeight: '400px',
        paddingTop: '60px',
        paddingBottom: '60px',
        paddingLeft: '20px',
        paddingRight: '20px',
      },
      mobile: {
        minHeight: '340px',
        paddingTop: '48px',
        paddingBottom: '48px',
        paddingLeft: '16px',
        paddingRight: '16px',
        gap: '16px',
      },
    },
  },

  container: {
    type: 'container',
    name: 'Container',
    category: 'layout',
    description: 'Centered 1200px content boundary with padding',
    defaultProps: {},
    defaultStyles: {
      desktop: {
        maxWidth: '1200px',
        marginLeft: 'auto',
        marginRight: 'auto',
        width: '100%',
        paddingLeft: '16px',
        paddingRight: '16px',
      },
    },
  },

  columns: {
    type: 'columns',
    name: '2-Column Split',
    category: 'layout',
    description: 'Side-by-side 2-column layout',
    defaultProps: {},
    defaultStyles: {
      desktop: {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: '32px',
        width: '100%',
        maxWidth: '1200px',
        alignItems: 'center',
      },
      mobile: {
        gridTemplateColumns: '1fr',
        gap: '20px',
      },
    },
  },

  grid: {
    type: 'grid',
    name: '3-Column Grid',
    category: 'layout',
    description: 'Flexible 3-column responsive grid',
    defaultProps: {},
    defaultStyles: {
      desktop: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '24px',
        width: '100%',
        maxWidth: '1200px',
      },
      tablet: {
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      },
      mobile: {
        gridTemplateColumns: '1fr',
        gap: '16px',
      },
    },
  },

  // -------------------------------------------------------------
  // CONTENT
  // -------------------------------------------------------------
  cards: {
    type: 'cards',
    name: 'Feature Card',
    category: 'content',
    description: 'Card with subtle border, shadow, and padding',
    defaultProps: {},
    defaultStyles: {
      desktop: {
        backgroundColor: '#ffffff',
        borderWidth: '1px',
        borderColor: '#cfe3f7',
        borderStyle: 'solid',
        borderRadius: '12px',
        paddingTop: '28px',
        paddingBottom: '28px',
        paddingLeft: '24px',
        paddingRight: '24px',
        boxShadow: '0 2px 4px 0 rgba(10, 61, 115, 0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      },
    },
  },

  testimonial: {
    type: 'testimonial',
    name: 'Testimonial Quote',
    category: 'content',
    description: 'Quote card with author, avatar, and company role',
    defaultProps: {
      quote: 'The visual page builder delivered unprecedented editorial speed for our marketing and publishing teams.',
      author: 'Marcus Vance',
      role: 'VP of Product, Horizon Global',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        maxWidth: '760px',
        backgroundColor: '#ffffff',
        borderWidth: '1px',
        borderColor: '#cfe3f7',
        borderRadius: '12px',
        padding: '32px',
        boxShadow: '0 4px 12px 0 rgba(10, 61, 115, 0.06)',
      },
    },
  },

  accordion: {
    type: 'accordion',
    name: 'FAQ Accordion',
    category: 'content',
    description: 'Interactive expandable frequently asked questions',
    defaultProps: {
      items: [
        {
          title: 'How does drag-and-drop page creation work?',
          content: 'You can drag components or full section templates directly onto the canvas, reposition them freely with snap guides, and customize every property visually.',
        },
        {
          title: 'Are published pages SEO-friendly and fast?',
          content: 'Yes, pages render as clean semantic HTML on the public site with pre-rendered meta tags, OpenGraph cards, and sub-second load times.',
        },
        {
          title: 'Can I connect dynamic collection data?',
          content: 'Yes, bind headlines, images, and card feeds directly to your CMS collections and database tables in one click.',
        },
      ],
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        maxWidth: '800px',
        marginBottom: '1rem',
      },
    },
  },

  tabs: {
    type: 'tabs',
    name: 'Tabbed Panel',
    category: 'content',
    description: 'Multi-tab content switcher',
    defaultProps: {
      tabs: [
        { title: 'Overview', content: 'Explore full responsive breakpoint styling, visual positioning, and instant previewing.' },
        { title: 'Performance', content: '60fps canvas interaction with automated debounced autosave and history restore.' },
        { title: 'Security', content: 'Role-based access controls and sanitization preventing any XSS execution.' },
      ],
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        maxWidth: '800px',
        marginBottom: '1.5rem',
      },
    },
  },

  gallery: {
    type: 'gallery',
    name: 'Media Gallery Grid',
    category: 'content',
    description: 'Multi-image responsive grid with rounded corners',
    defaultProps: {},
    defaultStyles: {
      desktop: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '16px',
        width: '100%',
        maxWidth: '1200px',
      },
      mobile: {
        gridTemplateColumns: '1fr',
      },
    },
  },

  // -------------------------------------------------------------
  // FORMS
  // -------------------------------------------------------------
  input: {
    type: 'input',
    name: 'Text Input',
    category: 'forms',
    description: 'Single-line form input field',
    defaultProps: {
      label: 'Work Email Address',
      placeholder: 'colleague@company.com',
      inputType: 'email',
    },
    defaultStyles: {
      desktop: {
        marginBottom: '1rem',
        width: '100%',
        maxWidth: '480px',
      },
    },
  },

  textarea: {
    type: 'textarea',
    name: 'Textarea Field',
    category: 'forms',
    description: 'Multi-line inquiry message box',
    defaultProps: {
      label: 'Project Details & Goals',
      placeholder: 'Describe your requirements, timeline, and goals...',
      rows: 4,
    },
    defaultStyles: {
      desktop: {
        marginBottom: '1rem',
        width: '100%',
        maxWidth: '480px',
      },
    },
  },

  submit_button: {
    type: 'submit_button',
    name: 'Submit Button',
    category: 'forms',
    description: 'Form submission button',
    defaultProps: {
      label: 'Send Inquiry',
    },
    defaultStyles: {
      desktop: {
        backgroundColor: '#0b6bcb',
        color: '#ffffff',
        paddingTop: '12px',
        paddingBottom: '12px',
        paddingLeft: '28px',
        paddingRight: '28px',
        borderRadius: '8px',
        fontSize: '15px',
        lineHeight: '20px',
        fontWeight: '600',
        fontFamily: MODERN_FONT_STACK,
        display: 'inline-block',
        cursor: 'pointer',
      },
    },
  },

  // -------------------------------------------------------------
  // NAVIGATION
  // -------------------------------------------------------------
  navbar: {
    type: 'navbar',
    name: 'Header Navbar',
    category: 'navigation',
    description: 'Navigation bar with brand logo and link items',
    defaultProps: {
      brandName: 'Aether CMS',
      links: [
        { label: 'Overview', href: '#overview' },
        { label: 'Features', href: '#features' },
        { label: 'Testimonials', href: '#testimonials' },
        { label: 'Contact', href: '#contact' },
      ],
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #cfe3f7',
        paddingTop: '16px',
        paddingBottom: '16px',
      },
    },
  },

  footer: {
    type: 'footer',
    name: 'Footer Section',
    category: 'navigation',
    description: 'Page footer with copyright and navigation links',
    defaultProps: {
      copyright: '© 2026 Aether CMS. All rights reserved.',
    },
    defaultStyles: {
      desktop: {
        width: '100%',
        paddingTop: '48px',
        paddingBottom: '48px',
        backgroundColor: '#f4f9ff',
        borderTop: '1px solid #cfe3f7',
      },
    },
  },
};

/**
 * Generate a unique ID for a component node.
 */
export function generateNodeId(prefix: string): string {
  return `node-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
}

/**
 * Instantiate a new ComponentNode from registry definition.
 */
export function createComponentNode(type: string): ComponentNode {
  const def = ELEMENT_REGISTRY[type];
  if (!def) {
    throw new Error(`Unknown element type: ${type}`);
  }

  return {
    id: generateNodeId(type),
    type: def.type,
    name: def.name,
    category: def.category,
    props: structuredClone(def.defaultProps),
    styles: structuredClone(def.defaultStyles),
    children: [],
  };
}

/**
 * Section Templates with realistic starter content
 */
export interface SectionTemplate {
  id: string;
  name: string;
  description: string;
  createNode: () => ComponentNode;
}

export const SECTION_TEMPLATES: SectionTemplate[] = [
  {
    id: 'hero',
    name: 'Hero Section',
    description: 'Headline, subtitle, primary/secondary buttons, and showcase visual',
    createNode: () => ({
      id: generateNodeId('section-hero'),
      type: 'section',
      name: 'Hero Section',
      category: 'layout',
      props: { tag: 'section' },
      styles: {
        desktop: {
          width: '100%',
          minHeight: '560px',
          paddingTop: '88px',
          paddingBottom: '88px',
          paddingLeft: '24px',
          paddingRight: '24px',
          backgroundColor: '#f4f9ff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '20px',
        },
        mobile: {
          minHeight: '400px',
          paddingTop: '56px',
          paddingBottom: '56px',
          paddingLeft: '16px',
          paddingRight: '16px',
          gap: '16px',
        },
      },
      children: [
        {
          id: generateNodeId('heading-hero'),
          type: 'heading',
          name: 'Hero Headline',
          category: 'basics',
          props: {
            text: 'Build Exceptional Digital Experiences with Speed',
            level: 1,
          },
          styles: {
            desktop: {
              fontSize: '56px',
              lineHeight: '64px',
              fontWeight: '800',
              color: '#0a3d73',
              textAlign: 'center',
              fontFamily: MODERN_FONT_STACK,
              maxWidth: '920px',
              marginBottom: '0px',
            },
            tablet: {
              fontSize: '44px',
              lineHeight: '52px',
            },
            mobile: {
              fontSize: '32px',
              lineHeight: '40px',
            },
          },
        },
        {
          id: generateNodeId('text-hero'),
          type: 'text',
          name: 'Hero Subtitle',
          category: 'basics',
          props: {
            text: 'Empower your team to visually compose, customize, and publish high-converting web pages with precision snapping, responsive breakpoints, and live CMS binding.',
          },
          styles: {
            desktop: {
              fontSize: '18px',
              lineHeight: '28px',
              color: '#4a6382',
              textAlign: 'center',
              fontFamily: MODERN_FONT_STACK,
              maxWidth: '720px',
              marginBottom: '8px',
            },
            mobile: {
              fontSize: '15px',
              lineHeight: '24px',
            },
          },
        },
        {
          id: generateNodeId('btn-hero'),
          type: 'button',
          name: 'Primary CTA Button',
          category: 'basics',
          props: {
            label: 'Start Designing Free',
            variant: 'primary',
            href: '#',
          },
          styles: {
            desktop: {
              backgroundColor: '#0b6bcb',
              color: '#ffffff',
              paddingTop: '14px',
              paddingBottom: '14px',
              paddingLeft: '32px',
              paddingRight: '32px',
              borderRadius: '8px',
              fontSize: '16px',
              lineHeight: '22px',
              fontWeight: '600',
              fontFamily: MODERN_FONT_STACK,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 4px 12px 0 rgba(11, 107, 203, 0.25)',
            },
          },
        },
        {
          id: generateNodeId('img-hero'),
          type: 'image',
          name: 'Hero Showcase Image',
          category: 'basics',
          props: {
            src: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80',
            alt: 'Analytics dashboard overview with graphs and user conversion metrics',
          },
          styles: {
            desktop: {
              width: '100%',
              maxWidth: '960px',
              aspectRatio: '16 / 9',
              borderRadius: '12px',
              objectFit: 'cover',
              marginTop: '16px',
              boxShadow: '0 20px 40px -15px rgba(10, 61, 115, 0.15)',
            },
            mobile: {
              aspectRatio: '4 / 3',
              borderRadius: '8px',
            },
          },
        },
      ],
    }),
  },
  {
    id: 'features',
    name: 'Features Grid Section',
    description: 'Header with 3-column feature cards with realistic titles and copy',
    createNode: () => ({
      id: generateNodeId('section-features'),
      type: 'section',
      name: 'Features Grid Section',
      category: 'layout',
      props: { tag: 'section' },
      styles: {
        desktop: {
          width: '100%',
          minHeight: '480px',
          paddingTop: '80px',
          paddingBottom: '80px',
          paddingLeft: '24px',
          paddingRight: '24px',
          backgroundColor: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '24px',
        },
        mobile: {
          paddingTop: '48px',
          paddingBottom: '48px',
          paddingLeft: '16px',
          paddingRight: '16px',
        },
      },
      children: [
        {
          id: generateNodeId('heading-features'),
          type: 'heading',
          name: 'Features Headline',
          category: 'basics',
          props: {
            text: 'Engineered for High-Velocity Teams',
            level: 2,
          },
          styles: {
            desktop: {
              fontSize: '40px',
              lineHeight: '48px',
              fontWeight: '700',
              color: '#0a3d73',
              textAlign: 'center',
              fontFamily: MODERN_FONT_STACK,
              marginBottom: '0px',
            },
          },
        },
        {
          id: generateNodeId('text-features'),
          type: 'text',
          name: 'Features Subtitle',
          category: 'basics',
          props: {
            text: 'Everything you need to craft pixel-perfect, responsive layouts without technical friction.',
          },
          styles: {
            desktop: {
              fontSize: '16px',
              lineHeight: '26px',
              color: '#4a6382',
              textAlign: 'center',
              fontFamily: MODERN_FONT_STACK,
              maxWidth: '680px',
              marginBottom: '16px',
            },
          },
        },
        {
          id: generateNodeId('grid-features'),
          type: 'grid',
          name: 'Features 3-Column Grid',
          category: 'layout',
          props: {},
          styles: {
            desktop: {
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '24px',
              width: '100%',
              maxWidth: '1200px',
            },
            mobile: {
              gridTemplateColumns: '1fr',
              gap: '16px',
            },
          },
          children: [
            {
              id: generateNodeId('card-1'),
              type: 'cards',
              name: 'Feature Card 1',
              category: 'content',
              props: {},
              styles: {
                desktop: {
                  backgroundColor: '#ffffff',
                  borderWidth: '1px',
                  borderColor: '#cfe3f7',
                  borderStyle: 'solid',
                  borderRadius: '12px',
                  padding: '28px',
                  boxShadow: '0 2px 4px 0 rgba(10, 61, 115, 0.04)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                },
              },
              children: [
                {
                  id: generateNodeId('h-card-1'),
                  type: 'heading',
                  name: 'Card Title 1',
                  category: 'basics',
                  props: { text: 'Freeform Positioning', level: 3 },
                  styles: {
                    desktop: {
                      fontSize: '20px',
                      lineHeight: '28px',
                      fontWeight: '700',
                      color: '#0a3d73',
                      fontFamily: MODERN_FONT_STACK,
                      textAlign: 'left',
                    },
                  },
                },
                {
                  id: generateNodeId('t-card-1'),
                  type: 'text',
                  name: 'Card Body 1',
                  category: 'basics',
                  props: {
                    text: 'Place elements with pixel precision, magnetic snap guides, and 8-point handles.',
                  },
                  styles: {
                    desktop: {
                      fontSize: '14px',
                      lineHeight: '22px',
                      color: '#4a6382',
                      fontFamily: MODERN_FONT_STACK,
                      textAlign: 'left',
                    },
                  },
                },
              ],
            },
            {
              id: generateNodeId('card-2'),
              type: 'cards',
              name: 'Feature Card 2',
              category: 'content',
              props: {},
              styles: {
                desktop: {
                  backgroundColor: '#ffffff',
                  borderWidth: '1px',
                  borderColor: '#cfe3f7',
                  borderStyle: 'solid',
                  borderRadius: '12px',
                  padding: '28px',
                  boxShadow: '0 2px 4px 0 rgba(10, 61, 115, 0.04)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                },
              },
              children: [
                {
                  id: generateNodeId('h-card-2'),
                  type: 'heading',
                  name: 'Card Title 2',
                  category: 'basics',
                  props: { text: 'Responsive Breakpoints', level: 3 },
                  styles: {
                    desktop: {
                      fontSize: '20px',
                      lineHeight: '28px',
                      fontWeight: '700',
                      color: '#0a3d73',
                      fontFamily: MODERN_FONT_STACK,
                      textAlign: 'left',
                    },
                  },
                },
                {
                  id: generateNodeId('t-card-2'),
                  type: 'text',
                  name: 'Card Body 2',
                  category: 'basics',
                  props: {
                    text: 'Preview and override typography, spacing, and layout independently on desktop, tablet, and mobile.',
                  },
                  styles: {
                    desktop: {
                      fontSize: '14px',
                      lineHeight: '22px',
                      color: '#4a6382',
                      fontFamily: MODERN_FONT_STACK,
                      textAlign: 'left',
                    },
                  },
                },
              ],
            },
            {
              id: generateNodeId('card-3'),
              type: 'cards',
              name: 'Feature Card 3',
              category: 'content',
              props: {},
              styles: {
                desktop: {
                  backgroundColor: '#ffffff',
                  borderWidth: '1px',
                  borderColor: '#cfe3f7',
                  borderStyle: 'solid',
                  borderRadius: '12px',
                  padding: '28px',
                  boxShadow: '0 2px 4px 0 rgba(10, 61, 115, 0.04)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                },
              },
              children: [
                {
                  id: generateNodeId('h-card-3'),
                  type: 'heading',
                  name: 'Card Title 3',
                  category: 'basics',
                  props: { text: 'Dynamic CMS Collections', level: 3 },
                  styles: {
                    desktop: {
                      fontSize: '20px',
                      lineHeight: '28px',
                      fontWeight: '700',
                      color: '#0a3d73',
                      fontFamily: MODERN_FONT_STACK,
                      textAlign: 'left',
                    },
                  },
                },
                {
                  id: generateNodeId('t-card-3'),
                  type: 'text',
                  name: 'Card Body 3',
                  category: 'basics',
                  props: {
                    text: 'Connect cards and lists directly to backend database collections for automated publishing.',
                  },
                  styles: {
                    desktop: {
                      fontSize: '14px',
                      lineHeight: '22px',
                      color: '#4a6382',
                      fontFamily: MODERN_FONT_STACK,
                      textAlign: 'left',
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
    }),
  },
  {
    id: 'testimonial',
    name: 'Testimonial Section',
    description: 'Headline with quote card, author avatar, and title credentials',
    createNode: () => ({
      id: generateNodeId('section-testimonial'),
      type: 'section',
      name: 'Testimonial Section',
      category: 'layout',
      props: { tag: 'section' },
      styles: {
        desktop: {
          width: '100%',
          minHeight: '420px',
          paddingTop: '80px',
          paddingBottom: '80px',
          paddingLeft: '24px',
          paddingRight: '24px',
          backgroundColor: '#f4f9ff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '24px',
        },
      },
      children: [
        {
          id: generateNodeId('testimonial-card'),
          type: 'testimonial',
          name: 'Customer Testimonial',
          category: 'content',
          props: {
            quote: 'This visual builder transformed our publication workflow. Our editors can launch custom landing pages in under 15 minutes without filing engineering tickets.',
            author: 'Elena Rostova',
            role: 'Head of Content Engineering, Atlas Media Group',
            avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
          },
          styles: {
            desktop: {
              width: '100%',
              maxWidth: '760px',
              backgroundColor: '#ffffff',
              borderWidth: '1px',
              borderColor: '#cfe3f7',
              borderRadius: '12px',
              padding: '36px',
              boxShadow: '0 8px 20px 0 rgba(10, 61, 115, 0.06)',
            },
          },
        },
      ],
    }),
  },
  {
    id: 'cta',
    name: 'Call to Action Section',
    description: 'High-contrast Marine section with headline, subtext, and action button',
    createNode: () => ({
      id: generateNodeId('section-cta'),
      type: 'section',
      name: 'Call to Action Section',
      category: 'layout',
      props: { tag: 'section' },
      styles: {
        desktop: {
          width: '100%',
          minHeight: '380px',
          paddingTop: '80px',
          paddingBottom: '80px',
          paddingLeft: '24px',
          paddingRight: '24px',
          backgroundColor: '#0a3d73',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '20px',
        },
        mobile: {
          paddingTop: '56px',
          paddingBottom: '56px',
          paddingLeft: '16px',
          paddingRight: '16px',
        },
      },
      children: [
        {
          id: generateNodeId('heading-cta'),
          type: 'heading',
          name: 'CTA Headline',
          category: 'basics',
          props: {
            text: 'Ready to Elevate Your Web Presence?',
            level: 2,
          },
          styles: {
            desktop: {
              fontSize: '40px',
              lineHeight: '48px',
              fontWeight: '700',
              color: '#ffffff',
              textAlign: 'center',
              fontFamily: MODERN_FONT_STACK,
              marginBottom: '0px',
            },
            mobile: {
              fontSize: '28px',
              lineHeight: '36px',
            },
          },
        },
        {
          id: generateNodeId('text-cta'),
          type: 'text',
          name: 'CTA Subtitle',
          category: 'basics',
          props: {
            text: 'Join forward-thinking content teams creating fast, responsive, and SEO-optimized web experiences.',
          },
          styles: {
            desktop: {
              fontSize: '16px',
              lineHeight: '26px',
              color: '#cfe3f7',
              textAlign: 'center',
              fontFamily: MODERN_FONT_STACK,
              maxWidth: '620px',
              marginBottom: '8px',
            },
          },
        },
        {
          id: generateNodeId('btn-cta-action'),
          type: 'button',
          name: 'CTA Button',
          category: 'basics',
          props: {
            label: 'Get Started Today',
            variant: 'primary',
            href: '#',
          },
          styles: {
            desktop: {
              backgroundColor: '#0b6bcb',
              color: '#ffffff',
              paddingTop: '14px',
              paddingBottom: '14px',
              paddingLeft: '32px',
              paddingRight: '32px',
              borderRadius: '8px',
              fontSize: '16px',
              lineHeight: '22px',
              fontWeight: '600',
              fontFamily: MODERN_FONT_STACK,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 4px 14px 0 rgba(0, 0, 0, 0.2)',
            },
          },
        },
      ],
    }),
  },
];
