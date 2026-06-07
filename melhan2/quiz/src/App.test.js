import { render, screen } from '@testing-library/react';
import App from './App';

// Updated test to match application content
test('renders app brand text', () => {
  render(<App />);
  const brandElements = screen.getAllByText(/Nadeem Beef Centre/i);
  expect(brandElements.length).toBeGreaterThan(0);
});
