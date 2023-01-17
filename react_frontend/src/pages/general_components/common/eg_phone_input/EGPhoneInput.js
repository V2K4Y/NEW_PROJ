import { Component, createRef } from "react";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import './EGPhoneInput.css';

class EGPhoneInput extends Component {
    constructor(props) {
        super(props);
        this.default_country = {
            'code': 'in',
            'phone_length': 13
        }
        this.state = {
            phone_length: this.default_country.phone_length
        }
        this.input_ref = createRef();
    }

    handleChange = (phone_val, country, event) => {
        let allowed_length = country.format.replace(/\s/g, '').replace(/-/, '').length;
        this.setState({ phone_length: allowed_length });
    }

    componentDidMount() {
        // We are setting attribute here also,because we want to fix on page load error message "Please match the format requsted".
        this.input_ref.current.setAttribute('oninvalid', "setCustomValidity('Please Enter Valid Mobile Number')");
        this.input_ref.current.setAttribute('oninput', "setCustomValidity('')");
    }

    render() {
        return (
            <PhoneInput
                country={this.default_country.code}
                placeholder="Enter Phone Number"
                autoFormat={false}
                countryCodeEditable={false}
                enableSearch
                // Mask for ae is not defined in Phone-input-2 libarary so that we define here masks for ae.
                masks={{ 'ae': "..-......." }}
                onChange={(phone_val, country, event) => {
                    this.props.parentChangeHandler({
                        target: {
                            name: this.props.name,
                            value: '+' + phone_val.slice(0, country.dialCode.length) + '-' + phone_val.slice(country.dialCode.length)
                        }
                    })
                    this.handleChange(phone_val, country, event);
                }}
                inputStyle={{
                    width: '100%',
                    border: 'none',
                    fontFamily: 'Poppins',
                    fontWeight: '500',
                    outline: 'none',
                    boxShadow: 'none'
                }}
                inputProps={{
                    pattern: `[0-9-+ ]{${this.state.phone_length}}`,
                    maxLength: this.state.phone_length,
                    ref: this.input_ref
                }}
            />
        )
    }
}

export default EGPhoneInput