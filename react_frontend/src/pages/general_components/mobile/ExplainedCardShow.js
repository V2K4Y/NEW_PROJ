import { Component } from 'react'
import Card from 'react-bootstrap/Card'
import './ExplainedCardShow.css'

function importAll(r) {
  let images = {};
  r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
  return images
}

const path_name = window.location.pathname
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY = ['Academy', 'Coaching', 'School', 'Institute', 'Classroom']
const WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY = ['Coaching Center', 'Coaching Institute', 'Coaching Business', 'Coaching Classes']

class ExplainedCardShow extends Component {
  constructor(props) {
    super(props)
    this.state = {
      card_show_content: [
        {
          card_show_image: images['card_show1.png'].default,
          card_show_heading1: "Higher",
          card_show_heading2: "Revenue",
          card_show_content: this.props.content_1,
          card_show_heading1_color: "#000000",
          card_show_heading2_color: "#F0512C",
          background_color: '#ffffff'
        },
        {
          card_show_image: images['card_show2.png'].default,
          card_show_heading1: "Automated",
          card_show_heading2: " Tests & Report Cards",
          card_show_content:  this.props.content_2,
          card_show_heading1_color: "#000000",
          card_show_heading2_color: "#F0512C",
          background_color: '#F7F7F7'
        },
        {
          card_show_image: images['card_show3.png'].default,
          card_show_heading1: "Your Own",
          card_show_heading2: this.props.heading3_2,
          card_show_content: this.props.content_3,
          card_show_heading1_color: "#F0512C",
          card_show_heading2_color: "#000000",
          background_color: '#ffffff'
        },
        {
          card_show_image: images[this.props.image_4].default,
          card_show_heading1: this.props.heading4_1,
          card_show_heading2: this.props.heading4_2,
          card_show_content: this.props.content_4,
          card_show_heading1_color: "#F0512C",
          card_show_heading2_color: "#000000",
          background_color: '#F7F7F7'
        },
        {
          card_show_image: images['card_show5.png'].default,
          card_show_heading1: "Powered by",
          card_show_heading2: "EduGorilla",
          card_show_content: "Your portal will be powered by EduGorilla, one of India’s most trusted Educational portals with 2 Crore+ students enrolled.",
          card_show_heading1_color: "#F0512C",
          card_show_heading2_color: "#000000",
          background_color: '#ffffff'
        },
        {
          card_show_image: images['card_show6.png'].default,
          card_show_heading1: "R&D Team for",
          card_show_heading2: "Content Creation",
          card_show_content: this.props.content_6,
          card_show_heading1_color: "#F0512C",
          card_show_heading2_color: "#000000",
          background_color: '#F7F7F7'
        },
      ],
      text_idx: 0
    }
  }

  componentDidMount() {
    this.timeout = setInterval(() => {
      let currentIdx = this.state.text_idx;
      this.setState({ text_idx: currentIdx + 1 });
    }, 3000);
  }

  componentDidUnmount() {
    clearInterval(this.timeout);

  }

  render() {
    return (
      <div className="row">
        <div className="col-12">
          <Card className="card_container">
            <Card.Body>
              <p className="heading1" style={{ marginBottom: "-6%", color: "#000000", display: path_name === '/' ? 'block' : 'none' }} >Why Gibbon for your online <span style={{ color: "#F0512C" }}>{WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY.length]}</span>?</p>
              <p className="heading1" style={{ marginBottom: "-6%", color: "#000000", display: path_name === '/coaching' ? 'block' : 'none' }} >Why Gibbon for your online <span style={{ color: "#F0512C" }}>{WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY.length]}</span>?</p>
              <p className="heading1" style={{ marginBottom: "-6%", color: "#000000", display: path_name === '/school' ? 'block' : 'none' }} >Why Gibbon for your<span style={{ color: "#F0512C" }}> School</span>?</p>
            </Card.Body>
          </Card>
          {this.state.card_show_content.map((card_show) => {
            return (
              <Card className="card_container" style={{ background: card_show.background_color }}>
                <p className="card_heading1" ><span style={{ color: card_show.card_show_heading1_color }}>{card_show.card_show_heading1} </span>
                  <span style={{ color: card_show.card_show_heading2_color }}>{card_show.card_show_heading2}</span></p>
                <h2 className="card_heading2">{card_show.card_show_content}</h2>
                 {/* id="why" is used here so that user can be directly directed to this section when #why appended to the url. */}
                <Card.Img src={card_show.card_show_image} alt='card_show' id="why" className="card_img"/>
              </Card>
            );
          })}
        </div>
      </div>
    )
  }
}

ExplainedCardShow.defaultProps = {
  content_1: "Earn upto ₹3 Lakh+ per month from your Academy using Digital Classrooms & Online Tests",
  heading3_2: "Online Academy",
  heading4_1: "India’s Largest",
  heading4_2: "Question Bank",
  content_2: "Each question from our 30 Lakh+ question bank is accompanied by detailed answer & automated report cards for swift assessment of student performance.",
  content_3: "Become EduGorilla’s partner & get a completely customizable website & app for your academy.",
  content_4: "We cover all the exams! From Sarkari to Entrance Exams. You can easily find good quality content for the exams that you target on our portal.",
  content_6: "Our content team has created a question bank of 30 Lakh+ questions that you can use to create tests for any exam.",
  image_4: "card_show4.png"
}

export default ExplainedCardShow
