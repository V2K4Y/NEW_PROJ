import React, { Component } from 'react'
import DesktopForm from '../../general_components/desktop/DesktopForm'
import DesktopformImg from '../../../assets/desktopform_img.png'
import './DesktopCoachingForm.css'

const WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY = [
    ['Center'],
    ['Institute'],
    ['Business'],
    ['Classes']
]

class DesktopCoachingForm extends Component {
    constructor(props) {
        super(props)
        this.state = {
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
            <div className="desktop_coaching_form_container">
                <div className="container-fluid">
                    <div className="desktop_main_container row">
                        <div className="col-md-6 col-xl-6">
                            <p className="desktop_solution_cards_heading" style={{ textAlign: "left" }}>
                                <span style={{ color: "#030303" }}>Start Your<br /></span> Online Coaching {WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY.length]} <br />
                                <span style={{ color: "#030303" }}>in Just</span>  30 Minutes
                            </p>
                            <img src={DesktopformImg} alt='desktopform_img' />
                        </div>
                        <div className="col-md-6 col-xl-6 coaching_form">
                            <DesktopForm
                                selectmenu_height="2.3em"
                                form_label_fontsize="1em"
                                form_label_marginbottom="0.3%"
                                desktop_form_submit_button_width="40%"
                                desktop_form_submit_button_left="28%"
                                desktop_form_submit_button_margintop="1em"
                                form_remarks_margintop="1%"
                                formend_heading_fontsize="1em"
                                formend_heading_left="-3%"
                            />
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default DesktopCoachingForm