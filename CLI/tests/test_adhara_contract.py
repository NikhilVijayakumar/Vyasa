"""The framework's executable protocol contract tests, run against the Vyasa application."""

import gc
import tempfile

from nikhi.adhara_sutra import CLIContractTests

from vyasa.adapters.runtime.app import create_app


class VyasaProtocolContract(CLIContractTests):
    def create_application(self):
        gc.collect()  # application names must be unique among live objects
        return create_app({"VYASA_HOME": tempfile.mkdtemp()})
