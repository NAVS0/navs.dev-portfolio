import { useForm, ValidationError } from '@formspree/react'

export default function Contact() {
  const [state, handleSubmit] = useForm('xwpnebad')

  return (
    <section id="contact" className="contact">
      <div className="contact-text">
        <h2>Tell me what you want to build</h2>
        <p>A website, an app, a game or a logo. Send a few lines about it and I’ll reply by email.</p>
        <address>
          <a href="mailto:rogelnavarro74@gmail.com">rogelnavarro74@gmail.com</a>
          <a href="tel:+639984518951">0998 451 8951</a>
          <span>Tigaon, Camarines Sur, Philippines</span>
        </address>
      </div>

      {state.succeeded ? (
        <p className="contact-sent" role="status">Message sent. Salamat! I’ll reply to the email address you gave.</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Your name</label>
          <input id="name" name="name" type="text" autoComplete="name" required />

          <label htmlFor="email">Your email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
          <ValidationError field="email" prefix="Email" errors={state.errors} className="form-error" />

          <label htmlFor="message">Your message</label>
          <textarea id="message" name="message" rows="6" required />
          <ValidationError field="message" prefix="Message" errors={state.errors} className="form-error" />

          <button type="submit" disabled={state.submitting}>{state.submitting ? 'Sending' : 'Send message'}</button>
          <ValidationError errors={state.errors} className="form-error" />
        </form>
      )}
    </section>
  )
}
