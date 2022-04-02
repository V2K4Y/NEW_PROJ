import { Component } from 'react'
import MobileForm from '../../general_components/mobile/MobileForm'
import './CoachingForm.css'

const COACHING_FORM_HEADING_AARAY = ['Center', 'Institute', 'Business', 'Classes']
const path_name = window.location.pathname

class CoachingForm extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
        }
    }

    componentDidMount() {
        this.timeout = setInterval(() => {
            let current_idx = this.state.text_idx;
            this.setState({ text_idx: current_idx + 1 });
        }, 3000);
    }

    componentDidUnmount() {
        clearInterval(this.timeout);

    }

    render() {
        return (
            <div id="get_started" className="row">
                <div className="col-12 coaching_form_container">
                    <div className="row">
                        <div className="col-12">
                            <p className="coaching_form_heading" style={{ display: path_name === '/coaching' ? 'block' : 'none' }}><span style={{ color: "#030303" }}>Start Your<br /></span> Online Coaching <span>{COACHING_FORM_HEADING_AARAY[this.state.text_idx % COACHING_FORM_HEADING_AARAY.length]} </span><br /><span style={{ color: "#030303" }}>in Just</span>  30 Minutes</p>
                            <p className="coaching_form_heading" style={{ display: path_name === '/school' ? 'block' : 'none' }}><span style={{ color: "#030303" }}>Let's get Your<br /></span>School<span style={{ color: "#030303" }}> online-Ready <br />in Just</span> 30 Minutes</p>
                        </div>
                        <div className="col-12">
                            <MobileForm />
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default CoachingForm
