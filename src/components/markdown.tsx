import { Fragment, type ReactNode } from "react";
import { assertNever } from "@/lib/assert-never";
import { parseBlocks, type Block } from "@/lib/markdown/parse-blocks";
import { parseInline, type Inline } from "@/lib/markdown/parse-inline";

type RenderText = (text: string) => ReactNode;

const HEADING_SIZES = ["text-xl", "text-lg", "text-base", "text-base", "text-sm", "text-sm"];

// Every piece becomes a React element, so a "<b>" in the text is shown as text, never run.
function renderInline(nodes: Inline[], renderText: RenderText): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return <Fragment key={index}>{renderText(node.text)}</Fragment>;
      case "code":
        return (
          <code key={index} className="rounded bg-chip px-1 font-mono text-[0.9em]">
            {node.text}
          </code>
        );
      case "strong":
        return (
          <strong key={index} className="font-semibold">
            {renderInline(node.children, renderText)}
          </strong>
        );
      case "em":
        return <em key={index}>{renderInline(node.children, renderText)}</em>;
      case "link":
        return (
          <a
            key={index}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline"
          >
            {renderInline(node.children, renderText)}
          </a>
        );
      default:
        return assertNever(node);
    }
  });
}

function renderBlocks(blocks: Block[], renderText: RenderText): ReactNode[] {
  return blocks.map((block, index) => {
    switch (block.type) {
      case "paragraph":
        return (
          <p key={index} className="whitespace-pre-line">
            {renderInline(parseInline(block.text), renderText)}
          </p>
        );
      case "heading": {
        // The page already has h1 and h2, so an answer starts at h3.
        const Tag = `h${Math.min(block.level + 2, 6)}` as "h3" | "h4" | "h5" | "h6";
        return (
          <Tag
            key={index}
            className={`${HEADING_SIZES[block.level - 1] ?? "text-base"} font-semibold`}
          >
            {renderInline(parseInline(block.text), renderText)}
          </Tag>
        );
      }
      case "code":
        return (
          <pre key={index} className="overflow-x-auto rounded-chip bg-chip p-3 font-mono text-sm">
            <code>{block.text}</code>
          </pre>
        );
      case "rule":
        return <hr key={index} className="border-line" />;
      case "quote":
        return (
          <blockquote key={index} className="space-y-3 border-l-2 border-line pl-3 text-muted">
            {renderBlocks(block.blocks, renderText)}
          </blockquote>
        );
      case "list": {
        const items = block.items.map((item, position) => (
          <li key={position} className="space-y-1">
            {renderBlocks(item, renderText)}
          </li>
        ));
        return block.ordered ? (
          <ol key={index} start={block.start} className="list-decimal space-y-1 pl-6">
            {items}
          </ol>
        ) : (
          <ul key={index} className="list-disc space-y-1 pl-6">
            {items}
          </ul>
        );
      }
      default:
        return assertNever(block);
    }
  });
}

// Markdown text as React elements. `renderText` handles the plain text between the markers,
// so the citation chips still work inside bold text, lists and so on.
export function Markdown({
  text,
  renderText = (plain) => plain,
}: {
  text: string;
  renderText?: RenderText;
}) {
  return <div className="space-y-3">{renderBlocks(parseBlocks(text), renderText)}</div>;
}
