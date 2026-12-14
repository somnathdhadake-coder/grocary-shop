export default function About() {
  return (
    <section className="about-section">
      <div className="about-container">
        <span className="section-tag">Our Story</span>
        <h1>About FreshCart Grocery Marketplace</h1>
        <p>
          FreshCart is an online grocery marketplace connecting local kirana stores and farm
          suppliers directly with shoppers — fresh produce, daily staples, and household essentials,
          ordered online and paid for securely, with a delivery slot that suits your day.
        </p>

        <div className="about-grid">
          <div className="about-card">
            <i className="fas fa-bullseye" />
            <h3>Our Mission</h3>
            <p>Bring neighbourhood grocers online and get fresh groceries to your door reliably.</p>
          </div>
          <div className="about-card">
            <i className="fas fa-eye" />
            <h3>Our Vision</h3>
            <p>Build India's most trusted platform for buying and selling everyday groceries.</p>
          </div>
          <div className="about-card">
            <i className="fas fa-leaf" />
            <h3>Freshness First</h3>
            <p>Every listing carries a pack size and expiry date, so what arrives is what you ordered.</p>
          </div>
          <div className="about-card">
            <i className="fas fa-users" />
            <h3>Community</h3>
            <p>Connecting local sellers, farms, and shoppers in one trusted marketplace.</p>
          </div>
        </div>

        <div className="about-story">
          <h2>Why We Started</h2>
          <p>
            Grocery shopping shouldn't mean a queue at the end of a long day. FreshCart was built to
            let local sellers list what's actually on their shelf, complete with pack sizes and
            expiry dates, so buyers can order with confidence — pay online or on delivery, and get an
            instant acknowledgement the moment payment clears.
          </p>
        </div>
      </div>
    </section>
  );
}
