import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { ReactNode } from "react";

interface SectionAccordionProps {
  title: string;
  subtitle?: string;
  defaultExpanded?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  children: ReactNode;
}

const accordionSx = {
  border: "1px solid var(--color-border)",
  borderRadius: "12px !important",
  boxShadow: "none",
  backgroundColor: "var(--color-surface-raised)",
  "&:before": { display: "none" },
  "&.Mui-expanded": {
    margin: 0,
  },
};

const summarySx = {
  minHeight: 48,
  px: 2,
  "&.Mui-expanded": {
    minHeight: 48,
  },
  "& .MuiAccordionSummary-content": {
    my: 1.25,
    "&.Mui-expanded": { my: 1.25 },
  },
};

export default function SectionAccordion({
  title,
  subtitle,
  defaultExpanded = false,
  expanded,
  onExpandedChange,
  children,
}: SectionAccordionProps) {
  const controlledProps =
    expanded !== undefined
      ? {
          expanded,
          onChange: (_: unknown, next: boolean) => onExpandedChange?.(next),
        }
      : { defaultExpanded };

  return (
    <Accordion {...controlledProps} disableGutters sx={accordionSx}>
      <AccordionSummary
        expandIcon={<ExpandMoreIcon sx={{ color: "var(--color-muted)" }} />}
        sx={summarySx}
      >
        <div className="min-w-0 pr-2">
          <p className="text-sm font-semibold text-ink">{title}</p>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-muted">{subtitle}</p>
          )}
        </div>
      </AccordionSummary>
      <AccordionDetails sx={{ px: 2, pb: 2, pt: 0 }}>{children}</AccordionDetails>
    </Accordion>
  );
}
