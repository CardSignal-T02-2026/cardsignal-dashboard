interface ChartFooterProps {
  sourceFile: string;
  explanation: string;
}

export function ChartFooter({ sourceFile, explanation }: ChartFooterProps) {
  return (
    <footer className="chart-footer">
      <div className="chart-source">Source: public/data/{sourceFile}</div>
      <p className="chart-explanation">{explanation}</p>
    </footer>
  );
}
