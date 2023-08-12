import { Component } from 'react'
import Form from 'react-bootstrap/Form'
import Button from 'react-bootstrap/Button'
import $ from 'jquery'
import { useNavigate } from 'react-router-dom'
import './MobileFormV2.css'
import EGPhoneInput from '../../common/eg_phone_input/EGPhoneInput'

const path_name = window.location.pathname
const url_all_params = new URLSearchParams(window.location.search);

let jobtitle_select_options;
let jobtitle_select_name;
if (path_name === '/coaching') {
    jobtitle_select_options = ["A Teacher", "A principal", "Student or a Learner", "A Professor", "A Lecturer"];
}
else if (path_name === '/school') {
    jobtitle_select_options = ["A Teacher", "A principal", "School Admin", "School Owner"];
    jobtitle_select_name = 'mx_Role_in_the_School';
}
else {
    jobtitle_select_options = ["A CEO", "A CTO", "A CFO", "A MD", "BOD", "A Teacher", "A principal", "An Owner", "A Coach", "A Publisher", "Student or a Learner"];
    jobtitle_select_name = 'JobTitle';
}
let url_param = {
    utm_medium: url_all_params.get('utm_medium') ? url_all_params.get('utm_medium') : (window.innerWidth <= 992 ? 'MWeb' : 'Web'),
    utm_source: url_all_params.get('utm_source') ? url_all_params.get('utm_source') : (path_name === '/school' ? ' Gibbon For School' : 'Gibbon LP'),
    utm_campaign: url_all_params.get('utm_campaign') ? url_all_params.get('utm_campaign') : 'Organic Search',
    utm_affiliate: url_all_params.get('utm_affiliate') ? url_all_params.get('utm_affiliate') : ""
}

class MobileFormClassV2 extends Component {
    constructor(props) {
        super(props);
        this.state = {
            form: {
                FirstName: '',
                EmailAddress: '',
                Mobile: '',
                JobTitle: '',
                mx_InterestedIn: '',
                other_interested_in: '',
                mx_City: '',
                mx_Do_You_Have_a_Coaching_Centre: '',
                mx_Number_of_students: '',
                Note: '',
                mx_Role_in_the_School: "",
                mx_Name_of_your_School: "",
                mx_Affiliate: url_param.utm_affiliate,
                SourceMedium: url_param.utm_medium,
                Source: url_param.utm_source,
                SourceCampaign: url_param.utm_campaign,
                mx_Source_URL: window.location.href,
                utm_medium: url_param.utm_medium,
                utm_source: url_param.utm_source,
                utm_campaign: url_param.utm_campaign
            },
            disabled: false,
        };
    }

    handleSubmit = (event) => {
        event.preventDefault();
        // Disable button
        if (this.state.disabled) {
            return;
        }
        this.setState({ disabled: true });
        const data = this.state.form;
        data.action = "gibbon_ppc_landing_page";
        let url = "https://testseries.edugorilla.com/api/v1/gen_leadsquared_lead";
        let navigate = this.props.navigate;
        $.post(url, data).done((response) => {
            if (response.status) {
                navigate('/submitted');
            } else {
                alert(response.msg);
                this.setState({ disabled: false });
            }
        }).fail(() => {
            alert("Server side error");
            this.setState({ disabled: false });
        });
    }

    handleInputChange = (event) => {
        this.setState({
            form: {
                ...this.state.form,
                [event.target.name]: event.target.value
            }
        })
    }

    componentDidMount() {
        $(".empty_selected").prop("selectedIndex", -1);
    }

    render() {
        return (
            <div className="row" style={window.location.pathname === '/ppc' ? { paddingLeft: '1.4rem', paddingRight: '1.4rem',paddingBottom: '3rem' } : {}}>
                <Form onSubmit={this.handleSubmit} className="col-12">
                    <Form.Group className="mb-3">
                        <Form.Label className="form_label_v2">Name<span className="text-red_v2">*</span></Form.Label>
                        <Form.Control className="select_menu_v2" name='FirstName' onChange={this.handleInputChange} type="text" required />
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <Form.Label className="form_label_v2" >Email<span className="text-red_v2">*</span></Form.Label>
                        <Form.Control className="select_menu_v2" name='EmailAddress' onChange={this.handleInputChange} type="email" required />
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <Form.Label className="form_label_v2" >Mobile<span className="text-red_v2">*</span></Form.Label>
                        <EGPhoneInput name={'Mobile'} parentChangeHandler={(event) => { this.handleInputChange(event); }} />
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <Form.Label className="form_label_v2" >
                            <span style={{ display: path_name === '/school' ? 'none' : 'block' }}>I am <span className="text-red_v2">*</span></span>
                            <span style={{ display: path_name === '/school' ? 'block' : 'none' }}>Role in the School<span className="text-red_v2">*</span></span>
                        </Form.Label><br />
                        <Form.Select name={jobtitle_select_name} className="select_menu_v2 empty_selected" type="select" required onChange={this.handleInputChange} >
                            {jobtitle_select_options.map((jobtitle_select, index) => <option value={jobtitle_select} key={index}>{jobtitle_select}</option>)}
                        </Form.Select>
                    </Form.Group>
                    <Form.Group style={{ display: path_name === '/school' ? 'none' : 'block' }}>
                        <Form.Group className="mb-2" controlId="formBasicproffesion">
                            <Form.Label className="form_label_v2" >Interested In<span className="text_red">*</span></Form.Label><br />
                            <Form.Select className="select_menu_v2 empty_selected" name='mx_InterestedIn' type="select" onChange={this.handleInputChange} required={path_name === '/school' ? false : true} >
                                <option value="Starting Online Education Business">Starting Online Education Business</option>
                                <option value="Live Classes For Own Institute">Live Classes For Own Institute</option>
                                <option value="White Label Test Series Portal">White Label Test Series Portal</option>
                                <option value="Other">Other</option>
                            </Form.Select>
                        </Form.Group>
                        <Form.Group style={{ marginBottom: "0.5em", display: this.state.form.mx_InterestedIn === 'Other' ? 'block' : 'none' }}>
                            <Form.Control name="other_interested_in" className="select_menu_v2" type="text" placeholder="Mention your interest" onChange={this.handleInputChange} required={this.state.form.mx_InterestedIn === 'Other' ? true : false} />
                        </Form.Group>
                    </Form.Group>
                    <Form.Group className="mb-3" style={{ display: path_name === '/school' ? 'none' : 'block' }}>
                        <Form.Label className="form_label_v2" >City<span className="text-red_v2">*</span></Form.Label>
                        <Form.Control className="select_menu_v2" name="mx_City" onChange={this.handleInputChange} type="text" required={path_name === '/school' ? false : true} />
                    </Form.Group>
                    <Form.Group style={{ display: path_name === '/ppc' ? 'none' : 'block' }}>
                        <Form.Group className="mb-3">
                            <Form.Label className="form_label_v2" > Do You Have a Coaching Centre?<span className="text-red_v2">*</span></Form.Label><br />
                            <div className="form-check form-check-inline" name="mx_Do_You_Have_a_Coaching_Centre" >
                                <input className="form-check-input" type="radio" name="mx_Do_You_Have_a_Coaching_Centre" value="Yes" onChange={this.handleInputChange} required={(path_name === '/school' || path_name === '/ppc') ? false : true} />
                                <label className="form-check-label" >Yes</label>
                            </div>
                            <div className="form-check form-check-inline" style={{ marginLeft: "5%" }}>
                                <input className="form-check-input" type="radio" name="mx_Do_You_Have_a_Coaching_Centre" value="No" onChange={this.handleInputChange} />
                                <label className="form-check-label" >No</label>
                            </div>
                        </Form.Group>
                        <Form.Group className="mb-3" style={{ marginTop: "1em", display: this.state.form.mx_Do_You_Have_a_Coaching_Centre === 'Yes' ? 'block' : 'none' }}>
                            <Form.Label className="form_label_v2" style={{ lineHeight: "1em", marginTop: "-0.7em" }}>How many students does your coaching centre has?<span className="text-red_v2">*</span></Form.Label>
                            <Form.Control className="select_menu_v2" name="mx_Number_of_students" onChange={this.handleInputChange} required={this.state.form.mx_Do_You_Have_a_Coaching_Centre === 'Yes' ? true : false} type="number" />
                        </Form.Group>
                    </Form.Group>
                    <Form.Group className="mb-3" style={{ display: path_name === '/ppc' ? 'none' : 'block' }}>
                        <Form.Label className="form_label_v2" >Remarks</Form.Label><br />
                        <Form.Control className="select_menu_v2" name="Note" onChange={this.handleInputChange} type="textarea" rows={2} size="sm" />
                    </Form.Group>
                    <Form.Group className="mb-3" style={{ display: path_name === '/school' ? 'block' : 'none' }}>
                        <Form.Label className="form_label_v2" >Name of your School<span className="text-red_v2">*</span></Form.Label>
                        <Form.Control className="select_menu_v2" name="mx_Name_of_your_School" onChange={this.handleInputChange} type="text" required={path_name === '/school' ? true : false} />
                    </Form.Group><br />
                    <Button type="submit" value="submit" className='submit_button_v2' disabled={this.state.disabled}><span className='submit_button_content_v2'>Get Details</span></Button>
                    <div className="form_end_v2" style={{ display: path_name === '/school' ? 'none' : 'block' }}>Join 3000+ Happy Brands</div>
                    <div className="form_end_v2" style={{ display: path_name === '/school' ? 'block' : 'none' }}>Join 3000+ Happy Schools</div>
                    <div className="form_end_tc_v2">By submitting details, you agree to our <a href="https://edugorilla.com/privacy-policy-2/" className='form_end_links'>Terms & Conditions</a>, and <a href="https://edugorilla.com/terms-and-conditions/" className='form_end_links'> Data Policy</a>. You may receive SMS/Call/Email/WhatsApp from us and can opt-out at any time.</div>
                </Form>
            </div>
        )
    }
}

//React Hook "useNavigate" is called in function. React component names must start with an uppercase letter.
const MobileFormV2 = (props) => {
    let navigate = useNavigate();
    return <MobileFormClassV2 {...props} navigate={navigate} />
};
export default MobileFormV2;