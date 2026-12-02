import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { HPRBadge } from "@/components/Badges";

describe("HPRBadge", () => {
  it("renders nothing for a doctor without an HPR ID", () => {
    const { container } = render(<HPRBadge hprId="" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the HPR ID is missing or blank", () => {
    expect(render(<HPRBadge />).container).toBeEmptyDOMElement();
    expect(render(<HPRBadge hprId="   " />).container).toBeEmptyDOMElement();
  });

  it("shows the badge, and the ID when asked, for a registered doctor", () => {
    render(<HPRBadge hprId="HPR-1234-5678" showId />);
    expect(screen.getByText(/HPR Verified/i)).toBeInTheDocument();
    expect(screen.getByText(/HPR-1234-5678/)).toBeInTheDocument();
  });
});
