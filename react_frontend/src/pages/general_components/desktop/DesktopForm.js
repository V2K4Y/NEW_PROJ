import { Component } from 'react';
import Form from 'react-bootstrap/Form';
import $ from 'jquery';
import { useNavigate } from 'react-router-dom';
import './DesktopForm.css';

const url_all_params = new URLSearchParams(window.location.search);
const path_name = window.location.pathname

let jobtitle_select_options;
let jobtitle_select_name;
if (path_name === '/coaching') {
    jobtitle_select_options = ["A Teacher", "A principal", "Student or a Learner", "A Professor", "A Lecturer"];
    jobtitle_select_name = 'JobTitle';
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
    utm_affiliate: url_all_params.get('utm_affiliate') ?  url_all_params.get('utm_affiliate'): ""
}
class DesktopFormClass extends Component {
    constructor(props) {
        super(props)
        this.state = {
            form: {
                FirstName: "",
                EmailAddress: "",
                Mobile: "",
                JobTitle: "",
                mx_InterestedIn: "",
                other_interested_in: "",
                mx_City: "",
                mx_Do_You_Have_a_Coaching_Centre: "",
                mx_Number_of_students: "",
                Note: "",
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
        }
    }

    handleSubmit = (event) => {
        event.preventDefault();
        //Disable button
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
            }
            else {
                alert(response.msg);
                this.setState({ disabled: false });
            }
        }).fail(() => {
            alert("Server side error")
            this.setState({ disabled: false })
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
            <div className="row" style={{ marginTop: path_name === '/school' ? '20%' : '' }}>
                <Form onSubmit={this.handleSubmit} className="form_text col-12" >
                    <Form.Group className="mb-2" controlId="formBasicName">
                        <Form.Label className="form_label" style={{ fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }} >Name<span className="text_red">*</span></Form.Label>
                        <Form.Control className="desktop_selectMenu" style={{ height: this.props.selectmenu_height }} name="FirstName" onChange={this.handleInputChange} type="text" required />
                    </Form.Group>
                    <Form.Group className="mb-2" controlId="formBasicEmail">
                        <Form.Label className="form_label" style={{ fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }} >Email<span className="text_red">*</span></Form.Label>
                        <Form.Control className="desktop_selectMenu" style={{ height: this.props.selectmenu_height }} name='EmailAddress' onChange={this.handleInputChange} type="email" required />
                    </Form.Group>
                    <Form.Group className="mb-2" controlId="formBasicMobile">
                        <Form.Label className="form_label" style={{ fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }} >Mobile<span className="text_red">*</span></Form.Label>
                        <Form.Control className="desktop_selectMenu" style={{ height: this.props.selectmenu_height }} name='Mobile' onChange={this.handleInputChange} type="tel" maxLength="10" required />
                    </Form.Group>
                    <Form.Group className="mb-2" controlId="formBasicproffesion">
                        <Form.Label>
                            <span className="form_label" style={{ display: path_name === '/school' ? 'none' : 'block', fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }}>I am<span className="text_red">*</span></span>
                            <span className="form_label" style={{ display: path_name === '/school' ? 'block' : 'none', fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }}>Role in the School<span className="text_red">*</span></span>
                        </Form.Label><br />
                        <Form.Select name={jobtitle_select_name} className="desktop_selectMenu empty_selected" style={{ height: this.props.selectmenu_height }} type="select" required onChange={this.handleInputChange} >
                            {jobtitle_select_options.map(jobtitle_select => <option className="selectmenu_option" value={jobtitle_select}>{jobtitle_select}</option>)}
                        </Form.Select>
                    </Form.Group>
                    <Form.Group style={{ display: path_name === '/school' ? 'none' : 'block' }}>
                        <Form.Group className="mb-2" controlId="formBasicproffesion">
                            <Form.Label className="form_label" style={{ fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }} >Interested In<span className="text_red">*</span></Form.Label><br />
                            <Form.Select className="desktop_selectMenu empty_selected" style={{ height: this.props.selectmenu_height }} name='mx_InterestedIn' type="select" onChange={this.handleInputChange} required={path_name === '/school' ? false : true} >
                                <option className="selectmenu_option" value="Starting Online Education Business">Starting Online Education Business</option>
                                <option className="selectmenu_option" value="Live Classes For Own Institute">Live Classes For Own Institute</option>
                                <option className="selectmenu_option" value="White Label Test Series Portal">White Label Test Series Portal</option>
                                <option className="selectmenu_option" value="Other">Other</option>
                            </Form.Select>
                        </Form.Group>
                        <Form.Group style={{ marginTop: "1em", display: this.state.form.mx_InterestedIn === 'Other' ? 'block' : 'none' }} >
                            <Form.Control className="desktop_selectMenu" style={{ height: this.props.selectmenu_height }} name='other_interested_in' type="text" placeholder="Mention your interest" onChange={this.handleInputChange} required={this.state.form.mx_InterestedIn === 'Other' ? true : false} />
                        </Form.Group>
                    </Form.Group>
                    <Form.Group className="mb-2" controlId="formBasicCity" style={{ display: path_name === '/school' ? 'none' : 'block' }}>
                        <Form.Label className="form_label" style={{ fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }} >City<span className="text_red">*</span></Form.Label>
                        <Form.Control className="desktop_selectMenu" style={{ height: this.props.selectmenu_height }} name="mx_City" onChange={this.handleInputChange} type="text" required={path_name === '/school' ? false : true} />
                    </Form.Group>
                    <Form.Group style={{ display: path_name === '/school' ? 'none' : 'block' }}>
                        <Form.Group>
                            <Form.Label className="form_label" style={{ fontSize: this.props.form_label_fontsize }} > Do You Have a Coaching Centre?<span className="text_red">*</span></Form.Label><br />
                            <div className="form-check form-check-inline" name="mx_Do_You_Have_a_Coaching_Centre" style={{ paddingLeft: "0" }}>
                                <input type="radio" name="mx_Do_You_Have_a_Coaching_Centre" value="Yes" onChange={this.handleInputChange} required={path_name === '/school' ? false : true} />
                                <label className="form_label" style={{ marginLeft: "0.2rem" }}>Yes</label>
                            </div>
                            <div className="form-check form-check-inline" style={{ marginLeft: "-1rem" }}>
                                <input type="radio" name="mx_Do_You_Have_a_Coaching_Centre" value="No" onChange={this.handleInputChange} />
                                <label className="form_label" style={{ marginLeft: "0.2rem" }}>No</label>
                            </div>
                        </Form.Group>
                        <Form.Group className="mb-2" style={{ display: this.state.form.mx_Do_You_Have_a_Coaching_Centre === 'Yes' ? 'block' : 'none' }} >
                            <Form.Label className="form_label">How many students does your coaching centre has?<span className="text-red">*</span></Form.Label>
                            <Form.Control className="desktop_selectMenu" style={{ height: this.props.selectmenu_height }} name="mx_Number_of_students" onChange={this.handleInputChange} type="number" required={this.state.form.mx_Do_You_Have_a_Coaching_Centre === 'Yes' ? true : false} />
                        </Form.Group>
                    </Form.Group>
                    <Form.Group className="mb-2" controlId="formBasicTextArea" style={{ display: path_name === '/school' ? 'none' : 'block' }}>
                        <Form.Group className="mb-2" controlId="exampleForm.ControlTextarea1">
                            <Form.Label className="form_label" style={{ marginTop: this.props.form_remarks_margintop, fontSize: this.props.form_label_fontsize, marginBottom: this.props.form_label_marginbottom }} >Remarks</Form.Label><br />
                            <Form.Control className="desktop_selectMenu" style={{ height: this.props.selectmenu_height }} name="Note" onChange={this.handleInputChange} type="textarea" rows={2} size="sm" />
                        </Form.Group>
                    </Form.Group>
                    <Form.Group className="mb-2" controlId="formBasicName" style={{ display: path_name === '/school' ? 'block' : 'none' }}>
                        <Form.Label className="form_label" style={{ fontSize: "1em", marginBottom: "0.3%" }} >Name of your School<span className="text_red">*</span></Form.Label>
                        <Form.Control className="desktop_selectMenu" style={{ height: "2.3em" }} name="mx_Name_of_your_School" onChange={this.handleInputChange} type="text" required={path_name === '/school' ? true : false} />
                    </Form.Group><br />
                    <button type="submit" value="submit" disabled={this.state.disabled} className='desktop_form_submit_button'
                        style={{
                            width: this.props.desktop_form_submit_button_width,
                            marginLeft: this.props.desktop_form_submit_button_left,
                            marginTop: this.props.desktop_form_submit_button_margintop
                        }}><span className='desktop_form_submit_button_content'>Get Details</span>
                    </button>
                    <p className="desktop_formend_heading" style={{ display: path_name === '/school' ? 'none' : 'block', fontSize: this.props.formend_heading_fontsize, marginLeft: this.props.formend_heading_left }}>Join 3000+ Happy Brands</p>
                    <p className="desktop_formend_heading" style={{ display: path_name === '/school' ? 'block' : 'none', fontSize: this.props.formend_heading_fontsize, marginLeft: this.props.formend_heading_left }}>Join 3000+ Happy Schools</p>
                    <div className="desktop_form_end_tc_v2">By submitting details, you agree to our <a href="https://edugorilla.com/privacy-policy-2/" className="desktop_form_end_links">Terms & Conditions</a>, and <a href="https://edugorilla.com/terms-and-conditions/" className="desktop_form_end_links"> Data Policy</a>. You may receive SMS/Call/Email/WhatsApp from us and can opt-out at any time.</div>
                </Form>
            </div>
        )
    }
}

DesktopFormClass.defaultProps = {
    selectmenu_height: "1.2em",
    form_label_fontsize: "0.9em",
    form_label_marginbottom: "-0.5%",
    desktop_form_submit_button_width: "65%",
    desktop_form_submit_button_left: "15%",
    form_remarks_margintop: "-2%",
    formend_heading_fontsize: "0.9em",
    formend_heading_left: "-4%",
}

//React Hook "useNavigate" is called in function. React component names must start with an uppercase letter.
const DesktopForm = (props) => {
    let navigate = useNavigate();
    return <DesktopFormClass {...props} navigate={navigate} />;
};
export default DesktopForm;