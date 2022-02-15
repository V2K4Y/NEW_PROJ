import React, { Component } from 'react'
import MobileForm from '../../general_components/mobile/MobileForm'
import './CoachingForm.css'

const COACHING_FORM_HEADING_AARAY = ['Center','Institute','Business','Classes']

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
            <div id="get_started">
                <div className="coaching_form_container">
                    <p className="coaching_form_heading"><span style={{ color: "#030303" }}>Start Your<br /></span> Online Coaching <span>{COACHING_FORM_HEADING_AARAY[this.state.text_idx % COACHING_FORM_HEADING_AARAY.length]} </span><br /><span style={{ color: "#030303" }}>in Just</span>  30 Minutes</p>
                    <MobileForm/>
                </div>
            </div>
        )
    }
}

export default CoachingForm
