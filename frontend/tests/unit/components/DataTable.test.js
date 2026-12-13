import { mount } from "@vue/test-utils";
import DataTable from "@/components/DataTable.vue";
import InlineCode from "@/components/InlineCode.vue";

describe("DataTable", () => {
  const defaultTableSlot = `
    <thead>
      <tr>
        <th>Name</th>
        <th>Age</th>
        <th>City</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Alice</td>
        <td>25</td>
        <td>New York</td>
      </tr>
      <tr>
        <td>Bob</td>
        <td>30</td>
        <td>Los Angeles</td>
      </tr>
      <tr>
        <td>Charlie</td>
        <td>35</td>
        <td>Chicago</td>
      </tr>
    </tbody>
  `;

  it("renders table with slotted headers and rows", () => {
    const wrapper = mount(DataTable, {
      slots: { default: defaultTableSlot },
    });

    expect(wrapper.find(".table-container").exists()).toBe(true);
    expect(wrapper.find("table.custom-table").exists()).toBe(true);
    expect(wrapper.find("thead").exists()).toBe(true);
    expect(wrapper.find("tbody").exists()).toBe(true);
  });

  it("renders correct number of header columns", () => {
    const wrapper = mount(DataTable, {
      slots: { default: defaultTableSlot },
    });
    const headerCells = wrapper.findAll("thead th");

    expect(headerCells).toHaveLength(3);
    expect(headerCells[0].text()).toBe("Name");
    expect(headerCells[1].text()).toBe("Age");
    expect(headerCells[2].text()).toBe("City");
  });

  it("renders correct number of rows and cells", () => {
    const wrapper = mount(DataTable, {
      slots: { default: defaultTableSlot },
    });
    const tableRows = wrapper.findAll("tbody tr");

    expect(tableRows).toHaveLength(3);

    const firstRowCells = tableRows[0].findAll("td");
    expect(firstRowCells).toHaveLength(3);
    expect(firstRowCells[0].text()).toBe("Alice");
    expect(firstRowCells[1].text()).toBe("25");
    expect(firstRowCells[2].text()).toBe("New York");
  });

  it("renders all row data correctly", () => {
    const expectedRows = [
      ["Alice", "25", "New York"],
      ["Bob", "30", "Los Angeles"],
      ["Charlie", "35", "Chicago"],
    ];
    const wrapper = mount(DataTable, {
      slots: { default: defaultTableSlot },
    });
    const tableRows = wrapper.findAll("tbody tr");

    expectedRows.forEach((row, rowIndex) => {
      const cells = tableRows[rowIndex].findAll("td");
      row.forEach((cell, cellIndex) => {
        expect(cells[cellIndex].text()).toBe(cell);
      });
    });
  });

  it("handles header-only slot content without rows", () => {
    const wrapper = mount(DataTable, {
      slots: {
        default: `
          <thead>
            <tr>
              <th>Name</th>
              <th>Age</th>
              <th>City</th>
            </tr>
          </thead>
        `,
      },
    });
    const tableRows = wrapper.findAll("tbody tr");

    expect(tableRows).toHaveLength(0);
    expect(wrapper.findAll("thead th")).toHaveLength(3);
  });

  it("renders nested Vue components inside header and body cells", () => {
    const wrapper = mount({
      template: `
        <DataTable>
          <thead>
            <tr>
              <th><InlineCode text="q8_0" /> KV + indexer cache</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><InlineCode text="q4_0" /> fallback</td>
            </tr>
          </tbody>
        </DataTable>
      `,
      components: { DataTable, InlineCode },
    });

    const inlineCodes = wrapper.findAllComponents(InlineCode);
    expect(inlineCodes).toHaveLength(2);
    expect(wrapper.find("thead th").text()).toBe("q8_0 KV + indexer cache");
    expect(wrapper.find("tbody td").text()).toBe("q4_0 fallback");
  });

  it("applies correct CSS classes", () => {
    const wrapper = mount(DataTable, {
      slots: { default: defaultTableSlot },
    });

    expect(wrapper.find(".table-container").exists()).toBe(true);
    expect(wrapper.find(".custom-table").exists()).toBe(true);
  });

  it("maintains table structure with uneven cell counts", () => {
    const wrapper = mount(DataTable, {
      slots: {
        default: `
          <thead>
            <tr>
              <th>Name</th>
              <th>Age</th>
              <th>City</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Alice</td><td>25</td></tr>
            <tr><td>Bob</td><td>30</td><td>Los Angeles</td><td>Extra</td></tr>
            <tr><td>Charlie</td></tr>
          </tbody>
        `,
      },
    });
    const tableRows = wrapper.findAll("tbody tr");

    expect(tableRows).toHaveLength(3);
    expect(tableRows[0].findAll("td")).toHaveLength(2);
    expect(tableRows[1].findAll("td")).toHaveLength(4);
    expect(tableRows[2].findAll("td")).toHaveLength(1);
  });

  it("applies default text alignment (left)", () => {
    const wrapper = mount(DataTable, {
      slots: { default: defaultTableSlot },
    });
    const table = wrapper.find(".custom-table");
    expect(table.element.style.textAlign).toBe("left");
  });

  it('applies "center" text alignment when prop is set', () => {
    const wrapper = mount(DataTable, {
      props: { textAlign: "center" },
      slots: { default: defaultTableSlot },
    });
    const table = wrapper.find(".custom-table");
    expect(table.element.style.textAlign).toBe("center");
  });

  it('applies "right" text alignment when prop is set', () => {
    const wrapper = mount(DataTable, {
      props: { textAlign: "right" },
      slots: { default: defaultTableSlot },
    });
    const table = wrapper.find(".custom-table");
    expect(table.element.style.textAlign).toBe("right");
  });

  it("warns for invalid textAlign prop value", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mount(DataTable, {
      props: { textAlign: "invalid" },
      slots: { default: defaultTableSlot },
    });
    expect(warn).toHaveBeenCalled();
    const warningMessage = warn.mock.calls.flat().join(" ");
    expect(warningMessage).toContain("Invalid prop: custom validator check failed for prop");
    warn.mockRestore();
  });
});
