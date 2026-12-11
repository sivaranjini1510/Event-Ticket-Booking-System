import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App.jsx';

describe('App', () => {
  it('renders the event booking welcome content', () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain('Event Ticket Booking');
    expect(markup).toContain('Find your next experience.');
  });
});
